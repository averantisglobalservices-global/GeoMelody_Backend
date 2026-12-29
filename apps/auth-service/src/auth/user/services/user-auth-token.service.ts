
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '@geomelody/database';

import { createHash, randomBytes } from 'crypto';

interface UserTokenPayload {
  id: string;
  email: string | null;
  role: {
    code: string;
  };
}

@Injectable()
export class UserAuthTokenService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Create access and refresh tokens for one active device.
   */
  async createTokens(
    user: UserTokenPayload,
    deviceId: string,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    const normalizedDeviceId = this.validateDeviceId(deviceId);

    if (user.role.code !== 'LISTENER') {
      throw new UnauthorizedException('Listener account required.');
    }

    const activeDevice = await this.databaseService.userDevice.findFirst({
      where: {
        userId: user.id,
        deviceId: normalizedDeviceId,
        isActive: true,
        revokedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (!activeDevice) {
      throw new UnauthorizedException(
        'This device is not active. Please log in again.',
      );
    }

    const accessToken = await this.generateAccessToken(
      user,
      normalizedDeviceId,
    );

    const refreshToken = this.generateRefreshToken();

    await this.databaseService.refreshToken.create({
      data: {
        userId: user.id,
        deviceId: normalizedDeviceId,
        tokenHash: this.hashRefreshToken(refreshToken),
        expiresAt: this.getRefreshTokenExpiry(),
      },
    });

    return {
      accessToken,
      refreshToken,
    };
  }

  /**
   * Rotate a refresh token.
   * The device ID in the request must match the device that owns the token.
   */
  async refreshTokens(
    refreshToken: string,
    deviceId: string,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    if (!refreshToken?.trim()) {
      throw new UnauthorizedException('Refresh token is required.');
    }

    const normalizedDeviceId = this.validateDeviceId(deviceId);
    const tokenHash = this.hashRefreshToken(refreshToken);
    const now = new Date();

    const result = await this.databaseService.$transaction(
      async (tx) => {
        const storedToken = await tx.refreshToken.findFirst({
          where: {
            tokenHash,
          },
        });

        if (
          !storedToken ||
          storedToken.revokedAt ||
          storedToken.expiresAt <= now ||
          !storedToken.deviceId ||
          storedToken.deviceId !== normalizedDeviceId
        ) {
          throw new UnauthorizedException(
            'Refresh token is invalid, expired, or belongs to another device.',
          );
        }

        const user = await tx.user.findUnique({
          where: {
            id: storedToken.userId,
          },
          include: {
            role: true,
          },
        });

        if (
          !user ||
          user.status !== 1 ||
          user.deletedAt ||
          !user.role ||
          user.role.status !== 1 ||
          user.role.deletedAt ||
          user.role.code !== 'LISTENER'
        ) {
          throw new UnauthorizedException(
            'User account is inactive or unavailable.',
          );
        }

        const activeDevice = await tx.userDevice.findFirst({
          where: {
            userId: user.id,
            deviceId: normalizedDeviceId,
            isActive: true,
            revokedAt: null,
          },
          select: {
            id: true,
          },
        });

        if (!activeDevice) {
          throw new UnauthorizedException(
            'This device is no longer active. Please log in again.',
          );
        }

        // Atomic rotation: only one request can consume this token.
        const revoked = await tx.refreshToken.updateMany({
          where: {
            id: storedToken.id,
            revokedAt: null,
            expiresAt: {
              gt: now,
            },
          },
          data: {
            revokedAt: now,
          },
        });

        if (revoked.count !== 1) {
          throw new UnauthorizedException(
            'Refresh token has already been used or revoked.',
          );
        }

        const newRefreshToken = this.generateRefreshToken();

        await tx.refreshToken.create({
          data: {
            userId: user.id,
            deviceId: normalizedDeviceId,
            tokenHash: this.hashRefreshToken(newRefreshToken),
            expiresAt: this.getRefreshTokenExpiry(),
          },
        });

        return {
          user: {
            id: user.id,
            email: user.email,
            role: {
              code: user.role.code,
            },
          },
          deviceId: normalizedDeviceId,
          refreshToken: newRefreshToken,
        };
      },
    );

    const accessToken = await this.generateAccessToken(
      result.user,
      result.deviceId,
    );

    return {
      accessToken,
      refreshToken: result.refreshToken,
    };
  }

  /**
   * Revoke one refresh token.
   * A token cannot be revoked from a different device.
   */
  async revokeRefreshToken(
    refreshToken: string,
    deviceId: string,
  ): Promise<void> {
    if (!refreshToken?.trim()) {
      throw new UnauthorizedException('Refresh token is required.');
    }

    const normalizedDeviceId = this.validateDeviceId(deviceId);
    const tokenHash = this.hashRefreshToken(refreshToken);

    const result = await this.databaseService.refreshToken.updateMany({
      where: {
        tokenHash,
        deviceId: normalizedDeviceId,
        revokedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      data: {
        revokedAt: new Date(),
      },
    });

    if (result.count !== 1) {
      throw new UnauthorizedException(
        'Refresh token is invalid, expired, already revoked, or belongs to another device.',
      );
    }
  }

  /**
   * Create a short-lived User access token.
   */
  private async generateAccessToken(
    user: UserTokenPayload,
    deviceId: string,
  ): Promise<string> {
    return this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        role: user.role.code,
        deviceId,
      },
      {
        expiresIn: '15m',
      },
    );
  }

  private generateRefreshToken(): string {
    return randomBytes(64).toString('base64url');
  }

  private hashRefreshToken(token: string): string {
    return createHash('sha256')
      .update(token)
      .digest('hex');
  }

  private getRefreshTokenExpiry(): Date {
    const days =
      this.configService.get<number>(
        'JWT_USER_REFRESH_EXPIRES_IN_DAYS',
      ) ?? 30;

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + days);

    return expiresAt;
  }

  private validateDeviceId(deviceId: string): string {
    const normalizedDeviceId = deviceId?.trim();

    if (
      !normalizedDeviceId ||
      normalizedDeviceId.length > 255
    ) {
      throw new UnauthorizedException(
        'A valid X-Device-ID header is required.',
      );
    }

    return normalizedDeviceId;
  }
}

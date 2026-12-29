
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '@geomelody/database';

interface UserJwtPayload {
  sub: string;
  email?: string | null;
  role: string;
  deviceId: string;
}

@Injectable()
export class UserJwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly databaseService: DatabaseService,
  ) {}

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    const authorization = request.headers.authorization;

    if (
      !authorization ||
      !authorization.startsWith('Bearer ')
    ) {
      throw new UnauthorizedException(
        'Access token required.',
      );
    }

    try {
      const token = authorization.substring(7);

      const payload =
        await this.jwtService.verifyAsync<UserJwtPayload>(
          token,
        );

      if (
        !payload.sub ||
        payload.role !== 'LISTENER' ||
        !payload.deviceId
      ) {
        throw new UnauthorizedException(
          'Invalid User access token.',
        );
      }

      const user = await this.databaseService.user.findFirst({
        where: {
          id: payload.sub,
          status: 1,
          deletedAt: null,
          role: {
            code: 'LISTENER',
            status: 1,
            deletedAt: null,
          },
        },
        select: {
          id: true,
          email: true,
          role: {
            select: {
              code: true,
            },
          },
        },
      });

      if (!user) {
        throw new UnauthorizedException(
          'User account is inactive or unavailable.',
        );
      }

      const activeDevice =
        await this.databaseService.userDevice.findFirst({
          where: {
            userId: user.id,
            deviceId: payload.deviceId,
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

      request.user = {
        sub: user.id,
        email: user.email,
        role: user.role.code,
        deviceId: payload.deviceId,
      };

      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new UnauthorizedException(
        'Invalid or expired access token.',
      );
    }
  }
}

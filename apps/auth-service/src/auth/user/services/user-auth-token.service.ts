
import {
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '@geomelody/database';
import { createHash, randomBytes } from 'crypto';

@Injectable()
export class UserAuthTokenService {
    constructor(
        private readonly databaseService: DatabaseService,
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
    ) { }

    // ============================================================
    // CREATE ACCESS + REFRESH TOKENS
    // ============================================================

    async createTokens(user: {
        id: string;
        email: string | null;
        role: {
            code: string;
        };
    }) {
        const accessToken = await this.generateAccessToken(user);

        const refreshToken = this.generateRefreshToken();

        await this.databaseService.refreshToken.create({
            data: {
                userId: user.id,
                tokenHash: this.hashRefreshToken(refreshToken),
                expiresAt: this.getRefreshTokenExpiry(),
            },
        });

        return {
            accessToken,
            refreshToken,
        };
    }

    // ============================================================
    // REFRESH TOKENS WITH ROTATION
    // ============================================================

    async refreshTokens(refreshToken: string) {
        if (!refreshToken) {
            throw new UnauthorizedException('Invalid refresh token.');
        }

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
                    storedToken.expiresAt <= now
                ) {
                    throw new UnauthorizedException(
                        'Refresh token is invalid or expired.',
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

                // Revoke the existing refresh token atomically.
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

                // Generate a new refresh token.
                const newRefreshToken = this.generateRefreshToken();

                await tx.refreshToken.create({
                    data: {
                        userId: user.id,
                        tokenHash: this.hashRefreshToken(newRefreshToken),
                        expiresAt: this.getRefreshTokenExpiry(),
                    },
                });

                return {
                    user,
                    refreshToken: newRefreshToken,
                };
            },
        );

        const accessToken = await this.generateAccessToken({
            id: result.user.id,
            email: result.user.email,
            role: {
                code: result.user.role.code,
            },
        });

        return {
            accessToken,
            refreshToken: result.refreshToken,
        };
    }

    // ============================================================
    // LOGOUT / REVOKE REFRESH TOKEN
    // ============================================================

    async revokeRefreshToken(refreshToken: string): Promise<void> {
        if (!refreshToken) {
            throw new UnauthorizedException('Invalid refresh token.');
        }

        const tokenHash = this.hashRefreshToken(refreshToken);

        const result = await this.databaseService.refreshToken.updateMany({
            where: {
                tokenHash,
                revokedAt: null,
            },
            data: {
                revokedAt: new Date(),
            },
        });

        if (result.count !== 1) {
            throw new UnauthorizedException(
                'Refresh token is invalid or already revoked.',
            );
        }
    }

    // ============================================================
    // GENERATE ACCESS TOKEN
    // ============================================================

    private async generateAccessToken(user: {
        id: string;
        email: string | null;
        role: {
            code: string;
        };
    }): Promise<string> {
        return this.jwtService.signAsync(
            {
                sub: user.id,
                email: user.email,
                role: user.role.code,
            },
            {
                expiresIn: '15m',
            },
        );
    }

    // ============================================================
    // GENERATE REFRESH TOKEN
    // ============================================================

    private generateRefreshToken(): string {
        return randomBytes(64).toString('base64url');
    }

    // ============================================================
    // HASH REFRESH TOKEN
    // ============================================================

    private hashRefreshToken(token: string): string {
        return createHash('sha256')
            .update(token)
            .digest('hex');
    }

    // ============================================================
    // REFRESH TOKEN EXPIRY
    // ============================================================

    private getRefreshTokenExpiry(): Date {
        const days =
            this.configService.get<number>(
                'JWT_USER_REFRESH_EXPIRES_IN_DAYS',
            ) ?? 30;

        const expiresAt = new Date();

        expiresAt.setDate(expiresAt.getDate() + days);

        return expiresAt;
    }
}

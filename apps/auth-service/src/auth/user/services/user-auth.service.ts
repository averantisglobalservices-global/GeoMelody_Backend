
import {
  Injectable,
  HttpException,
  HttpStatus,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';

import {
  randomInt,
  randomBytes,
  createHash,
} from 'crypto';

import { DatabaseService } from '@geomelody/database';

import { SendOtpDto } from '../dto/send-otp.dto';
import { VerifyOtpDto } from '../dto/verify-otp.dto';

import { RegistrationOtpService } from '../../artist/services/registration-otp.service';
import { UserAuthTokenService } from './user-auth-token.service';

interface DeviceMetadata {
  deviceName: string | null;
  deviceType: string | null;
  platform: string | null;
  manufacturer: string | null;
  model: string | null;
  osVersion: string | null;
  appVersion: string | null;
  appBuild: string | null;
  pushToken: string | null;
}

@Injectable()
export class UserAuthService {
  private readonly OTP_EXPIRY_MINUTES = 2;
  private readonly OTP_RESEND_COOLDOWN_SECONDS = 30;
  private readonly MAX_OTP_SENDS = 5;
  private readonly OTP_RATE_LIMIT_MINUTES = 15;
  private readonly MAX_OTP_ATTEMPTS = 5;

  private readonly DEVICE_SWITCH_EXPIRY_MINUTES = 5;

  constructor(
    private readonly database: DatabaseService,
    private readonly otpService: RegistrationOtpService,
    private readonly userAuthTokenService: UserAuthTokenService,
  ) {}

  // ==========================================================
  // HELPERS
  // ==========================================================

  private generateUserOtp(): string {
    return randomInt(1000, 10000).toString();
  }

  private generateSwitchToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private hashToken(token: string): string {
    return createHash('sha256')
      .update(token)
      .digest('hex');
  }

  private validateDeviceId(deviceId: string): string {
    const normalizedDeviceId = deviceId?.trim();

    if (
      !normalizedDeviceId ||
      normalizedDeviceId.length > 255
    ) {
      throw new BadRequestException(
        'A valid X-Device-ID header is required.',
      );
    }

    return normalizedDeviceId;
  }

  private getDeviceMetadata(
    deviceInfo?:
      | SendOtpDto['deviceInfo']
      | Record<string, unknown>
      | null,
  ): DeviceMetadata {
    const info = deviceInfo ?? {};

    const getString = (value: unknown): string | null =>
      typeof value === 'string' ? value : null;

    return {
      deviceName: getString(info.deviceName),
      deviceType: getString(info.deviceType),
      platform: getString(info.platform),
      manufacturer: getString(info.manufacturer),
      model: getString(info.model),
      osVersion: getString(info.osVersion),
      appVersion: getString(info.appVersion),
      appBuild: getString(info.appBuild),
      pushToken: getString(info.pushToken),
    };
  }

  private getProfileNextStep(user: {
    firstName: string | null;
    lastName: string | null;
  }): string {
    return !user.firstName?.trim() || !user.lastName?.trim()
      ? 'COMPLETE_PROFILE'
      : 'OPEN_HOME';
  }

  private formatUser(user: any) {
    return {
      id: user.id,
      countryCode: user.countryCode,
      countryCallCode: user.countryCallCode,
      mobile: user.mobile,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role.code,
      mobileVerified: user.mobileVerified,
      profileCompletionPercentage:
        user.profileCompletionPercentage,
    };
  }

  private isActiveListener(user: any): boolean {
    return Boolean(
      user &&
      user.status === 1 &&
      !user.deletedAt &&
      user.role &&
      user.role.status === 1 &&
      !user.role.deletedAt &&
      user.role.code === 'LISTENER',
    );
  }

  // ==========================================================
  // REGISTER / REACTIVATE DEVICE
  // ==========================================================

  private async activateDevice(
    tx: any,
    userId: string,
    deviceId: string,
    deviceInfo: DeviceMetadata,
  ) {
    const now = new Date();

    // Revoke refresh tokens belonging to every other device.
    await tx.refreshToken.updateMany({
      where: {
        userId,
        deviceId: {
          not: deviceId,
        },
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });

    // Deactivate every other active device.
    await tx.userDevice.updateMany({
      where: {
        userId,
        isActive: true,
        deviceId: {
          not: deviceId,
        },
      },
      data: {
        isActive: false,
        revokedAt: now,
      },
    });

    // Create the device or reactivate its existing history record.
    return tx.userDevice.upsert({
      where: {
        userId_deviceId: {
          userId,
          deviceId,
        },
      },
      create: {
        userId,
        deviceId,
        ...deviceInfo,
        isActive: true,
        lastLoginAt: now,
        lastActiveAt: now,
        revokedAt: null,
      },
      update: {
        ...deviceInfo,
        isActive: true,
        lastLoginAt: now,
        lastActiveAt: now,
        revokedAt: null,
      },
    });
  }

  // ==========================================================
  // SEND OTP
  // ==========================================================

  async sendOtp(
    dto: SendOtpDto,
    deviceId: string,
  ) {
    const normalizedDeviceId = this.validateDeviceId(deviceId);

    const countryCode = dto.countryCode.trim().toUpperCase();
    const countryCallCode = dto.countryCallCode.trim();
    const mobile = dto.mobile.trim();

    // RESEND COOLDOWN
    const latestOtp =
      await this.database.userLoginOtp.findFirst({
        where: {
          countryCode,
          mobile,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

    if (latestOtp) {
      const secondsSinceLastRequest = Math.floor(
        (Date.now() - latestOtp.createdAt.getTime()) / 1000,
      );

      if (
        secondsSinceLastRequest <
        this.OTP_RESEND_COOLDOWN_SECONDS
      ) {
        const remainingSeconds =
          this.OTP_RESEND_COOLDOWN_SECONDS -
          secondsSinceLastRequest;

        throw new HttpException(
          `Please wait ${remainingSeconds} seconds before requesting another OTP.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    // RATE LIMIT
    const rateLimitStart = new Date(
      Date.now() -
        this.OTP_RATE_LIMIT_MINUTES * 60 * 1000,
    );

    const recentOtpCount =
      await this.database.userLoginOtp.count({
        where: {
          countryCode,
          mobile,
          createdAt: {
            gte: rateLimitStart,
          },
        },
      });

    if (recentOtpCount >= this.MAX_OTP_SENDS) {
      throw new HttpException(
        'Maximum OTP requests reached. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // GENERATE AND HASH OTP
    const otp = this.generateUserOtp();

    const otpHash =
      await this.otpService.hashOtp(otp);

    const expiresAt = new Date(
      Date.now() +
        this.OTP_EXPIRY_MINUTES * 60 * 1000,
    );

    // SAVE OTP AND DEVICE INFORMATION
    const loginOtp =
      await this.database.userLoginOtp.create({
        data: {
          countryCode,
          countryCallCode,
          mobile,
          deviceId: normalizedDeviceId,
          deviceInfo: dto.deviceInfo
            ? JSON.parse(JSON.stringify(dto.deviceInfo))
            : undefined,
          otpHash,
          expiresAt,
        },
      });

    // SEND OTP TO MOBILE
    try {
      await this.otpService.sendMobileOtp(
        countryCallCode,
        mobile,
        otp,
      );
    } catch (error) {
      await this.database.userLoginOtp.update({
        where: {
          id: loginOtp.id,
        },
        data: {
          expiresAt: new Date(),
        },
      });

      throw error;
    }

    // return {
    //   success: true,
    //   message: 'OTP sent successfully.',
    //   loginId: loginOtp.id,

    //   // Development/testing only.
    //   ...(process.env.NODE_ENV !== 'production'
    //     ? { otp }
    //     : {}),


    //   otpExpiresAt: expiresAt,
    //   resendAvailableIn:
    //     this.OTP_RESEND_COOLDOWN_SECONDS,
    //   nextStep: 'VERIFY_OTP',
    // };
    return {
  success: true,
  message: 'OTP sent successfully.',
  loginId: loginOtp.id,
  otp, // OTP included in response
  otpExpiresAt: expiresAt,
  resendAvailableIn: this.OTP_RESEND_COOLDOWN_SECONDS,
  nextStep: 'VERIFY_OTP',
};
  }

  // ==========================================================
  // VERIFY OTP
  // ==========================================================

  async verifyOtp(
    dto: VerifyOtpDto,
    deviceId: string,
  ) {
    const normalizedDeviceId = this.validateDeviceId(deviceId);

    const loginOtp =
      await this.database.userLoginOtp.findUnique({
        where: {
          id: dto.loginId,
        },
      });

    if (!loginOtp) {
      throw new UnauthorizedException(
        'Invalid login request.',
      );
    }

    if (loginOtp.verifiedAt) {
      throw new BadRequestException(
        'OTP has already been used.',
      );
    }

    if (loginOtp.expiresAt <= new Date()) {
      throw new UnauthorizedException(
        'OTP has expired. Please request a new OTP.',
      );
    }

    if (loginOtp.attempts >= this.MAX_OTP_ATTEMPTS) {
      throw new UnauthorizedException(
        'Maximum OTP attempts exceeded. Please request a new OTP.',
      );
    }

    // OTP must be verified from the device that requested it.
    if (loginOtp.deviceId !== normalizedDeviceId) {
      throw new UnauthorizedException(
        'OTP verification must be completed on the requesting device.',
      );
    }

    const isValidOtp =
      await this.otpService.compareOtp(
        dto.otp,
        loginOtp.otpHash,
      );

    if (!isValidOtp) {
      await this.database.userLoginOtp.updateMany({
        where: {
          id: loginOtp.id,
          verifiedAt: null,
          expiresAt: {
            gt: new Date(),
          },
          attempts: {
            lt: this.MAX_OTP_ATTEMPTS,
          },
        },
        data: {
          attempts: {
            increment: 1,
          },
        },
      });

      throw new UnauthorizedException('Invalid OTP.');
    }

    // CONSUME OTP AND FIND / CREATE USER
    const result = await this.database.$transaction(
      async (tx) => {
        const now = new Date();

        const otpUpdate =
          await tx.userLoginOtp.updateMany({
            where: {
              id: loginOtp.id,
              deviceId: normalizedDeviceId,
              verifiedAt: null,
              expiresAt: {
                gt: now,
              },
              attempts: {
                lt: this.MAX_OTP_ATTEMPTS,
              },
            },
            data: {
              verifiedAt: now,
            },
          });

        if (otpUpdate.count !== 1) {
          throw new UnauthorizedException(
            'OTP is invalid, expired or already used.',
          );
        }

        // FIND EXISTING USER
        let user = await tx.user.findFirst({
          where: {
            countryCode: loginOtp.countryCode,
            mobile: loginOtp.mobile,
          },
          include: {
            role: true,
          },
        });

        let isNewUser = false;

        if (user) {
          if (
            user.status !== 1 ||
            user.deletedAt
          ) {
            throw new UnauthorizedException(
              'User account is inactive or unavailable.',
            );
          }

          if (
            !user.role ||
            user.role.status !== 1 ||
            user.role.deletedAt
          ) {
            throw new UnauthorizedException(
              'User role is inactive or unavailable.',
            );
          }

          if (user.role.code !== 'LISTENER') {
            throw new UnauthorizedException(
              'Listener account required.',
            );
          }

          user = await tx.user.update({
            where: {
              id: user.id,
            },
            data: {
              mobileVerified: true,
              countryCallCode: loginOtp.countryCallCode,
            },
            include: {
              role: true,
            },
          });
        } else {
          const listenerRole =
            await tx.role.findUnique({
              where: {
                code: 'LISTENER',
              },
            });

          if (
            !listenerRole ||
            listenerRole.status !== 1 ||
            listenerRole.deletedAt
          ) {
            throw new BadRequestException(
              'Listener role is not configured or inactive.',
            );
          }

          user = await tx.user.create({
            data: {
              countryCode: loginOtp.countryCode,
              countryCallCode: loginOtp.countryCallCode,
              mobile: loginOtp.mobile,
              mobileVerified: true,
              roleId: listenerRole.id,
              status: 1,
              lastLoginAt: now,
            },
            include: {
              role: true,
            },
          });

          isNewUser = true;
        }

        // CHECK EXISTING ACTIVE DEVICE
        const activeDevice =
          await tx.userDevice.findFirst({
            where: {
              userId: user.id,
              isActive: true,
              revokedAt: null,
            },
          });

        const metadata = this.getDeviceMetadata(
          loginOtp.deviceInfo as Record<string, unknown> | null,
        );

        // DIFFERENT DEVICE: REQUIRE CONFIRMATION
        if (
          activeDevice &&
          activeDevice.deviceId !== normalizedDeviceId
        ) {
          const switchToken = this.generateSwitchToken();

          const challengeExpiresAt = new Date(
            now.getTime() +
              this.DEVICE_SWITCH_EXPIRY_MINUTES * 60 * 1000,
          );

          await tx.deviceSwitchChallenge.create({
            data: {
              userId: user.id,
              currentDeviceId: activeDevice.deviceId,
              newDeviceId: normalizedDeviceId,
              tokenHash: this.hashToken(switchToken),
              expiresAt: challengeExpiresAt,
              deviceInfo: JSON.parse(JSON.stringify(metadata)),
            },
          });

          return {
            user,
            isNewUser,
            requiresConfirmation: true as const,
            switchToken,
            challengeExpiresAt,
          };
        }

        // FIRST DEVICE OR SAME DEVICE
        await this.activateDevice(
          tx,
          user.id,
          normalizedDeviceId,
          metadata,
        );

        await tx.user.update({
          where: {
            id: user.id,
          },
          data: {
            lastLoginAt: now,
          },
        });

        return {
          user,
          isNewUser,
          requiresConfirmation: false as const,
        };
      },
      {
        maxWait: 10000,
        timeout: 20000,
      },
    );

    // DEVICE SWITCH REQUIRED
    if (result.requiresConfirmation) {
      return {
        success: true,
        message:
          'Account already registered on another device. Continue?',
        data: {
          requiresConfirmation: true,
          nextStep: 'CONFIRM_DEVICE_SWITCH',
          switchToken: result.switchToken,
          expiresAt: result.challengeExpiresAt,
          user: this.formatUser(result.user),
        },
      };
    }

    // ISSUE TOKENS FOR FIRST / SAME DEVICE
    const tokens =
      await this.userAuthTokenService.createTokens(
        result.user,
        normalizedDeviceId,
      );

    return {
      success: true,
      message: result.isNewUser
        ? 'Registration successful.'
        : 'Login successful.',
      data: {
        isNewUser: result.isNewUser,
        nextStep: this.getProfileNextStep(result.user),
        user: this.formatUser(result.user),
        tokens: {
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
        },
      },
    };
  }

  // ==========================================================
  // CONFIRM DEVICE SWITCH
  // ==========================================================

  async confirmDeviceSwitch(
    switchToken: string,
    deviceId: string,
  ) {
    if (!switchToken?.trim()) {
      throw new BadRequestException(
        'Switch token is required.',
      );
    }

    const normalizedDeviceId = this.validateDeviceId(deviceId);
    const tokenHash = this.hashToken(switchToken.trim());
    const now = new Date();

    const result = await this.database.$transaction(
      async (tx) => {
        const challenge =
          await tx.deviceSwitchChallenge.findUnique({
            where: {
              tokenHash,
            },
          });

        if (
          !challenge ||
          challenge.usedAt ||
          challenge.expiresAt <= now
        ) {
          throw new UnauthorizedException(
            'Device switch token is invalid or expired.',
          );
        }

        if (challenge.newDeviceId !== normalizedDeviceId) {
          throw new UnauthorizedException(
            'Device switch must be confirmed from the requesting device.',
          );
        }

        // ENSURE THE OLD DEVICE IS STILL ACTIVE
        const activeDevice =
          await tx.userDevice.findFirst({
            where: {
              userId: challenge.userId,
              isActive: true,
              revokedAt: null,
            },
          });

        if (
          !activeDevice ||
          activeDevice.deviceId !== challenge.currentDeviceId
        ) {
          throw new UnauthorizedException(
            'The active device has changed. Please verify your OTP again.',
          );
        }

        // CONSUME SWITCH CHALLENGE ONCE
        const challengeUpdate =
          await tx.deviceSwitchChallenge.updateMany({
            where: {
              id: challenge.id,
              usedAt: null,
              expiresAt: {
                gt: now,
              },
            },
            data: {
              usedAt: now,
            },
          });

        if (challengeUpdate.count !== 1) {
          throw new UnauthorizedException(
            'Device switch request has already been used.',
          );
        }

        // REVOKE OLD DEVICE REFRESH TOKENS
        await tx.refreshToken.updateMany({
          where: {
            userId: challenge.userId,
            deviceId: challenge.currentDeviceId,
            revokedAt: null,
          },
          data: {
            revokedAt: now,
          },
        });

        // DEACTIVATE OLD DEVICE
        await tx.userDevice.updateMany({
          where: {
            userId: challenge.userId,
            deviceId: challenge.currentDeviceId,
            isActive: true,
          },
          data: {
            isActive: false,
            revokedAt: now,
          },
        });

        // LOAD METADATA FROM THIS CHALLENGE
        const metadata = this.getDeviceMetadata(
          challenge.deviceInfo as Record<string, unknown> | null,
        );

        // ACTIVATE NEW DEVICE
        await this.activateDevice(
          tx,
          challenge.userId,
          normalizedDeviceId,
          metadata,
        );

        // FIND AND VALIDATE USER
        const user = await tx.user.findUnique({
          where: {
            id: challenge.userId,
          },
          include: {
            role: true,
          },
        });

        // Explicit null check fixes TS18047 and TS2345.
        if (!user) {
          throw new UnauthorizedException(
            'User account is unavailable.',
          );
        }

        if (!this.isActiveListener(user)) {
          throw new UnauthorizedException(
            'User account is inactive or unavailable.',
          );
        }

        await tx.user.update({
          where: {
            id: user.id,
          },
          data: {
            lastLoginAt: now,
          },
        });

        return {
          user,
        };
      },
      {
        maxWait: 10000,
        timeout: 20000,
      },
    );

    // ISSUE TOKENS AFTER SUCCESSFUL SWITCH
    const tokens =
      await this.userAuthTokenService.createTokens(
        result.user,
        normalizedDeviceId,
      );

    return {
      success: true,
      message: 'Device switched successfully.',
      data: {
        nextStep: this.getProfileNextStep(result.user),
        user: this.formatUser(result.user),
        tokens: {
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
        },
      },
    };
  }
}

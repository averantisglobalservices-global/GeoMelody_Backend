
import {
  Injectable,
  HttpException,
  HttpStatus,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';

import { randomInt } from 'crypto';

import { DatabaseService } from '@geomelody/database';

import { SendOtpDto } from '../dto/send-otp.dto';
import { VerifyOtpDto } from '../dto/verify-otp.dto';

import { RegistrationOtpService } from '../../artist/services/registration-otp.service';
import { UserAuthTokenService } from './user-auth-token.service';

@Injectable()
export class UserAuthService {
  private readonly OTP_EXPIRY_MINUTES = 2;
  private readonly OTP_RESEND_COOLDOWN_SECONDS = 30;
  private readonly MAX_OTP_SENDS = 5;
  private readonly OTP_RATE_LIMIT_MINUTES = 15;
  private readonly MAX_OTP_ATTEMPTS = 5;

  constructor(
    private readonly database: DatabaseService,
    private readonly otpService: RegistrationOtpService,
    private readonly userAuthTokenService: UserAuthTokenService,
  ) {}

  // ==========================================================
  // GENERATE FOUR-DIGIT USER OTP
  // ==========================================================

  private generateUserOtp(): string {
    return randomInt(1000, 10000).toString();
  }

  // ==========================================================
  // SEND USER LOGIN / REGISTRATION OTP
  // ==========================================================

  async sendOtp(dto: SendOtpDto) {
    const countryCode = dto.countryCode.trim();
    const mobile = dto.mobile.trim();

    // --------------------------------------------------------
    // CHECK RECENT OTP REQUEST
    // --------------------------------------------------------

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

    // --------------------------------------------------------
    // RESEND COOLDOWN
    // --------------------------------------------------------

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

    // --------------------------------------------------------
    // RATE LIMIT
    // --------------------------------------------------------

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

    // --------------------------------------------------------
    // GENERATE FOUR-DIGIT OTP
    // --------------------------------------------------------

    const otp = this.generateUserOtp();

    // --------------------------------------------------------
    // HASH OTP
    // --------------------------------------------------------

    const otpHash =
      await this.otpService.hashOtp(otp);

    // --------------------------------------------------------
    // OTP EXPIRY
    // --------------------------------------------------------

    const expiresAt = new Date(
      Date.now() +
        this.OTP_EXPIRY_MINUTES * 60 * 1000,
    );

    // --------------------------------------------------------
    // SAVE OTP
    // --------------------------------------------------------

    const loginOtp =
      await this.database.userLoginOtp.create({
        data: {
          countryCode,
          mobile,
          otpHash,
          expiresAt,
        },
      });

    // --------------------------------------------------------
    // SEND MOBILE OTP
    // --------------------------------------------------------

    try {
      await this.otpService.sendMobileOtp(
        countryCode,
        mobile,
        otp,
      );
    } catch (error) {
      // Invalidate OTP if delivery fails.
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

    // --------------------------------------------------------
    // RESPONSE
    // --------------------------------------------------------

    return {
      success: true,
      message: 'OTP sent successfully.',
      loginId: loginOtp.id,
      otp: otp, // Add this line
      otpExpiresAt: expiresAt,
      resendAvailableIn:
        this.OTP_RESEND_COOLDOWN_SECONDS,
      nextStep: 'VERIFY_OTP',
    };
  }

  // ==========================================================
  // VERIFY USER LOGIN / REGISTRATION OTP
  // ==========================================================

  async verifyOtp(dto: VerifyOtpDto) {
    // --------------------------------------------------------
    // FIND OTP REQUEST
    // --------------------------------------------------------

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

    // --------------------------------------------------------
    // OTP ALREADY USED
    // --------------------------------------------------------

    if (loginOtp.verifiedAt) {
      throw new BadRequestException(
        'OTP has already been used.',
      );
    }

    // --------------------------------------------------------
    // OTP EXPIRED
    // --------------------------------------------------------

    if (loginOtp.expiresAt <= new Date()) {
      throw new UnauthorizedException(
        'OTP has expired. Please request a new OTP.',
      );
    }

    // --------------------------------------------------------
    // MAXIMUM OTP ATTEMPTS
    // --------------------------------------------------------

    if (
      loginOtp.attempts >= this.MAX_OTP_ATTEMPTS
    ) {
      throw new UnauthorizedException(
        'Maximum OTP attempts exceeded. Please request a new OTP.',
      );
    }

    // --------------------------------------------------------
    // COMPARE OTP
    // --------------------------------------------------------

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

      throw new UnauthorizedException(
        'Invalid OTP.',
      );
    }

    // --------------------------------------------------------
    // REGISTER OR LOGIN USER
    // --------------------------------------------------------

    const result =
      await this.database.$transaction(
        async (tx) => {
          // Atomically consume OTP.
          const otpUpdate =
            await tx.userLoginOtp.updateMany({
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
                verifiedAt: new Date(),
              },
            });

          if (otpUpdate.count !== 1) {
            throw new UnauthorizedException(
              'OTP is invalid, expired or already used.',
            );
          }

          // --------------------------------------------------
          // FIND EXISTING USER
          // --------------------------------------------------

          const existingUser =
            await tx.user.findFirst({
              where: {
                countryCode: loginOtp.countryCode,
                mobile: loginOtp.mobile,
              },
              include: {
                role: true,
              },
            });

          // --------------------------------------------------
          // EXISTING USER LOGIN
          // --------------------------------------------------

          if (existingUser) {
            if (
              existingUser.status !== 1 ||
              existingUser.deletedAt
            ) {
              throw new UnauthorizedException(
                'User account is inactive or unavailable.',
              );
            }

            if (!existingUser.role) {
              throw new UnauthorizedException(
                'User role is not configured.',
              );
            }

            if (
              existingUser.role.status !== 1 ||
              existingUser.role.deletedAt
            ) {
              throw new UnauthorizedException(
                'User role is inactive.',
              );
            }

            if (
              existingUser.role.code !== 'LISTENER'
            ) {
              throw new UnauthorizedException(
                'Listener account required.',
              );
            }

            const updatedUser =
              await tx.user.update({
                where: {
                  id: existingUser.id,
                },
                data: {
                  mobileVerified: true,
                  lastLoginAt: new Date(),
                },
                include: {
                  role: true,
                },
              });

            return {
              user: updatedUser,
              isNewUser: false,
            };
          }

          // --------------------------------------------------
          // FIND LISTENER ROLE
          // --------------------------------------------------

          const listenerRole =
            await tx.role.findUnique({
              where: {
                code: 'LISTENER',
              },
            });

          if (!listenerRole) {
            throw new BadRequestException(
              'Listener role is not configured.',
            );
          }

          if (
            listenerRole.status !== 1 ||
            listenerRole.deletedAt
          ) {
            throw new BadRequestException(
              'Listener role is inactive.',
            );
          }

          // --------------------------------------------------
          // CREATE NEW LISTENER USER
          // --------------------------------------------------

          const newUser =
            await tx.user.create({
              data: {
                countryCode: loginOtp.countryCode,
                mobile: loginOtp.mobile,
                mobileVerified: true,
                roleId: listenerRole.id,
                status: 1,
                lastLoginAt: new Date(),
              },
              include: {
                role: true,
              },
            });

          return {
            user: newUser,
            isNewUser: true,
          };
        },
      );

    // --------------------------------------------------------
    // GENERATE ACCESS + REFRESH TOKENS
    // --------------------------------------------------------

    const tokens =
      await this.userAuthTokenService.createTokens(
        result.user,
      );

    // --------------------------------------------------------
    // PROFILE COMPLETION
    // --------------------------------------------------------

    const isProfileIncomplete =
      !result.user.firstName?.trim() ||
      !result.user.lastName?.trim();

    const nextStep =
      isProfileIncomplete
        ? 'COMPLETE_PROFILE'
        : 'OPEN_HOME';

    // --------------------------------------------------------
    // RESPONSE
    // --------------------------------------------------------

    return {
      success: true,

      message: result.isNewUser
        ? 'Registration successful.'
        : 'Login successful.',

      isNewUser: result.isNewUser,

      nextStep,

      user: {
        id: result.user.id,
        countryCode: result.user.countryCode,
        mobile: result.user.mobile,
        email: result.user.email,
        firstName: result.user.firstName,
        lastName: result.user.lastName,
        role: result.user.role.code,
        mobileVerified:
          result.user.mobileVerified,
        profileCompletionPercentage:
          result.user.profileCompletionPercentage,
      },

      tokens: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    };
  }
}

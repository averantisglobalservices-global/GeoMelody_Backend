
import {
  Body,
  BadRequestException,
  Controller,
  Headers,
  Post,
} from '@nestjs/common';

import { UserAuthService } from '../services/user-auth.service';
import { UserAuthTokenService } from '../services/user-auth-token.service';

import { SendOtpDto } from '../dto/send-otp.dto';
import { VerifyOtpDto } from '../dto/verify-otp.dto';
import { RefreshTokenDto } from '../dto/refresh-token.dto';
import { ConfirmDeviceSwitchDto } from '../dto/confirm-device-switch.dto';

@Controller('api/v1/user/auth')
export class UserAuthController {
  constructor(
    private readonly userAuthService: UserAuthService,
    private readonly userAuthTokenService: UserAuthTokenService,
  ) {}

  /**
   * Validate the client-supplied device identifier.
   */
  private getDeviceId(deviceId?: string): string {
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

  /**
   * POST /api/v1/user/auth/send-otp
   */
  @Post('send-otp')
  async sendOtp(
    @Body() dto: SendOtpDto,
    @Headers('x-device-id') deviceId: string,
  ) {
    const normalizedDeviceId = this.getDeviceId(deviceId);

    const result = await this.userAuthService.sendOtp(
      dto,
      normalizedDeviceId,
    );

    return {
      success: true,
      message: result.message,
      data: {
        loginId: result.loginId,
        ...(result.otp ? { otp: result.otp } : {}),
        otpExpiresAt: result.otpExpiresAt,
        resendAvailableIn: result.resendAvailableIn,
        nextStep: result.nextStep,
      },
    };
  }

  /**
   * POST /api/v1/user/auth/verify-otp
   */
  @Post('verify-otp')
  async verifyOtp(
    @Body() dto: VerifyOtpDto,
    @Headers('x-device-id') deviceId: string,
  ) {
    const normalizedDeviceId = this.getDeviceId(deviceId);

    return this.userAuthService.verifyOtp(
      dto,
      normalizedDeviceId,
    );
  }

  /**
   * POST /api/v1/user/auth/confirm-device-switch
   */
  @Post('confirm-device-switch')
  async confirmDeviceSwitch(
    @Body() dto: ConfirmDeviceSwitchDto,
    @Headers('x-device-id') deviceId: string,
  ) {
    const normalizedDeviceId = this.getDeviceId(deviceId);

    return this.userAuthService.confirmDeviceSwitch(
      dto.switchToken,
      normalizedDeviceId,
    );
  }

  /**
   * POST /api/v1/user/auth/refresh
   */
  @Post('refresh')
  async refreshToken(
    @Body() dto: RefreshTokenDto,
    @Headers('x-device-id') deviceId: string,
  ) {
    const normalizedDeviceId = this.getDeviceId(deviceId);

    const tokens = await this.userAuthTokenService.refreshTokens(
      dto.refreshToken,
      normalizedDeviceId,
    );

    return {
      success: true,
      message: 'Tokens refreshed successfully.',
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    };
  }

  /**
   * POST /api/v1/user/auth/logout
   */
  @Post('logout')
  async logout(
    @Body() dto: RefreshTokenDto,
    @Headers('x-device-id') deviceId: string,
  ) {
    const normalizedDeviceId = this.getDeviceId(deviceId);

    await this.userAuthTokenService.revokeRefreshToken(
      dto.refreshToken,
      normalizedDeviceId,
    );

    return {
      success: true,
      message: 'Logged out successfully.',
      data: null,
    };
  }
}

import {
  Body,
  Controller,
  Post,
} from '@nestjs/common';

import { UserAuthService } from '../services/user-auth.service';
import { UserAuthTokenService } from '../services/user-auth-token.service';

import { SendOtpDto } from '../dto/send-otp.dto';
import { VerifyOtpDto } from '../dto/verify-otp.dto';
import { RefreshTokenDto } from '../dto/refresh-token.dto';

@Controller('api/v1/user/auth')
export class UserAuthController {
  constructor(
    private readonly userAuthService: UserAuthService,
    private readonly userAuthTokenService: UserAuthTokenService,
  ) {}

  // SEND OTP
  @Post('send-otp')
  async sendOtp(@Body() dto: SendOtpDto) {
    const result = await this.userAuthService.sendOtp(dto);

    return {
      success: true,
      message: result.message,
      data: {
        loginId: result.loginId,
        otp: result.otp,
        otpExpiresAt: result.otpExpiresAt,
        resendAvailableIn: result.resendAvailableIn,
        nextStep: result.nextStep,
      },
    };
  }

  // VERIFY OTP
  @Post('verify-otp')
  async verifyOtp(@Body() dto: VerifyOtpDto) {
    const result = await this.userAuthService.verifyOtp(dto);

    return {
      success: true,
      message: result.message,
      data: {
        isNewUser: result.isNewUser,
        nextStep: result.nextStep,
        user: result.user,
        tokens: result.tokens,
      },
    };
  }

  // REFRESH TOKENS
  @Post('refresh')
  async refreshToken(@Body() dto: RefreshTokenDto) {
    const tokens =
      await this.userAuthTokenService.refreshTokens(
        dto.refreshToken,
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

  // LOGOUT
  @Post('logout')
  async logout(@Body() dto: RefreshTokenDto) {
    await this.userAuthTokenService.revokeRefreshToken(
      dto.refreshToken,
    );

    return {
      success: true,
      message: 'Logged out successfully.',
      data: null,
    };
  }
}

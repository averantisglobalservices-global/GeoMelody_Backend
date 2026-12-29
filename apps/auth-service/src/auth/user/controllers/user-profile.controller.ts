import {
  Body,
  Controller,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { Request } from 'express';

import {
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from '@geomelody/auth';

import { UserProfileService } from '../services/user-profile.service';
import { UpdateUserProfileDto } from '../dto/update-user-profile.dto';
import { UserJwtAuthGuard } from '../guards/user-jwt-auth.guard';

type AuthenticatedRequest = Request & {
  user: {
    sub: string;
    role?: string;
  };
};

@Controller('api/v1/user/profile')
@UseGuards(UserJwtAuthGuard, RolesGuard)
@Roles('LISTENER')
export class UserProfileController {
  constructor(
    private readonly userProfileService: UserProfileService,
  ) {}

  // UPDATE USER PROFILE
  // PATCH /api/v1/user/profile

  @Patch()
  async updateProfile(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateUserProfileDto,
  ) {
    const result = await this.userProfileService.updateProfile(
      request.user.sub,
      dto,
    );

    return {
      success: true,
      message: result.message ?? 'Profile updated successfully.',
      data: {
        nextStep: result.nextStep,
        user: result.user,
      },
    };
  }
}

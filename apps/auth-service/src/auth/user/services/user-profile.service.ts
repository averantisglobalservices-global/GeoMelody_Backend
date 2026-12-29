
import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import { DatabaseService } from '@geomelody/database';
import { UpdateUserProfileDto } from '../dto/update-user-profile.dto';

@Injectable()
export class UserProfileService {
  constructor(
    private readonly database: DatabaseService,
  ) {}

  async updateProfile(
    userId: string,
    dto: UpdateUserProfileDto,
  ) {
    const user = await this.database.user.findFirst({
      where: {
        id: userId,
        deletedAt: null,
      },
      include: {
        role: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    if (
      user.status !== 1 ||
      user.role.code !== 'LISTENER' ||
      user.role.status !== 1 ||
      user.role.deletedAt
    ) {
      throw new UnauthorizedException(
        'Invalid User App account.',
      );
    }

    const firstName = dto.firstName.trim();
   // const lastName = dto.lastName.trim();

    const updatedUser = await this.database.user.update({
      where: {
        id: userId,
      },
      data: {
        firstName,
        // lastName,
        profileCompletionPercentage: 100,
      },
      include: {
        role: true,
      },
    });

    return {
      success: true,
      message: 'Profile completed successfully.',
      nextStep: 'OPEN_HOME',
      user: {
        id: updatedUser.id,
        countryCode: updatedUser.countryCode,
        mobile: updatedUser.mobile,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        role: updatedUser.role.code,
        profileCompletionPercentage:
          updatedUser.profileCompletionPercentage,
      },
    };
  }
}

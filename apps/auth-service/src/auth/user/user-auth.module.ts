
import { Module } from '@nestjs/common';

import { DatabaseModule } from '@geomelody/database';
import { GeoMelodyConfigModule } from '@geomelody/config';

import { UserAuthController } from './controllers/user-auth.controller';
import { UserAuthService } from './services/user-auth.service';

import { RegistrationOtpService } from '../artist/services/registration-otp.service';
import { UserAuthTokenService } from './services/user-auth-token.service';
import { UserProfileService } from './services/user-profile.service';
import { UserProfileController } from './controllers/user-profile.controller';
@Module({
  imports: [
    DatabaseModule,
    GeoMelodyConfigModule,
  ],
  controllers: [
    UserAuthController,
    UserProfileController,
  ],
  providers: [
    UserAuthService,
    RegistrationOtpService,
    UserAuthTokenService,
    UserProfileService,
  ],
  exports: [
    UserAuthService,
  ],
})
export class UserAuthModule {}

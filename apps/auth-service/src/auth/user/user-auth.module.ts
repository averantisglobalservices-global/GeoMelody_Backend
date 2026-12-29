
import { Module } from '@nestjs/common';

import { DatabaseModule } from '@geomelody/database';
import { GeoMelodyConfigModule } from '@geomelody/config';

import { UserAuthController } from './controllers/user-auth.controller';
import { UserAuthService } from './services/user-auth.service';

import { RegistrationOtpService } from '../artist/services/registration-otp.service';
import { UserAuthTokenService } from './services/user-auth-token.service';
import { UserProfileService } from './services/user-profile.service';
import { UserProfileController } from './controllers/user-profile.controller';
import { UserHomeController } from './controllers/user-home.controller';
import { UserHomeService } from './services/user-home.service';
import { StorageModule } from '@geomelody/storage';
import { UserJwtAuthGuard } from './guards/user-jwt-auth.guard';
@Module({
  imports: [
    DatabaseModule,
    GeoMelodyConfigModule,
    StorageModule,
  ],
  controllers: [
    UserAuthController,
    UserProfileController,
    UserHomeController,
  ],
  providers: [
    UserAuthService,
    RegistrationOtpService,
    UserAuthTokenService,
    UserProfileService,
    UserHomeService,
    UserJwtAuthGuard,

  ],
  exports: [
    UserAuthService,
    UserHomeService,
    UserJwtAuthGuard,
  ],
})
export class UserAuthModule {}

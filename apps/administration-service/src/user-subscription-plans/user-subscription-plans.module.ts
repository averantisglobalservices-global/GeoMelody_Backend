import { Module } from '@nestjs/common';

import { DatabaseModule } from '@geomelody/database';

import { UserSubscriptionPlansController } from './controllers/user-subscription-plans.controller';
import { UserSubscriptionPlansService } from './services/user-subscription-plans.service';

@Module({
  imports: [DatabaseModule],
  controllers: [UserSubscriptionPlansController],
  providers: [UserSubscriptionPlansService],
  exports: [UserSubscriptionPlansService],
})
export class UserSubscriptionPlansModule {}
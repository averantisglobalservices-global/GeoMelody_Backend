import { Module } from '@nestjs/common';

import { DatabaseModule } from '@geomelody/database';

import { PlanTypesController } from './controllers/plan-types.controller';
import { PlanTypesService } from './services/plan-types.service';   


@Module({
  imports: [
    DatabaseModule,
  ],

  controllers: [
    PlanTypesController,
  ],

  providers: [
    PlanTypesService,
  ],

  exports: [
    PlanTypesService,
  ],
})
export class PlanTypesModule {}
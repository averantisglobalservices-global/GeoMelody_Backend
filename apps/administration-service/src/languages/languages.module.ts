
import { Module } from '@nestjs/common';

import { DatabaseModule } from '@geomelody/database';

import { LanguagesController } from './controllers/languages.controller';
import { LanguagesService } from './services/languages.service';

@Module({
  imports: [
    DatabaseModule,
  ],

  controllers: [
    LanguagesController,
  ],

  providers: [
    LanguagesService,
  ],

  exports: [
    LanguagesService,
  ],
})
export class LanguagesModule {}

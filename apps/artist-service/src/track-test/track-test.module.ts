import { Module } from '@nestjs/common';
import { TrackTestController } from './track-test.controller';

@Module({
  controllers: [TrackTestController],
})
export class TrackTestModule {}

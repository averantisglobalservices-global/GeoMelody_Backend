
import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common';

import {
  // UserJwtAuthGuard,
  Roles,
  RolesGuard,
} from '@geomelody/auth';

import { UserHomeService } from '../services/user-home.service';
import { UserJwtAuthGuard } from '../guards/user-jwt-auth.guard';

@Controller('api/v1/user/home')
@UseGuards(UserJwtAuthGuard, RolesGuard)
@Roles('LISTENER')
export class UserHomeController {
  constructor(
    private readonly userHomeService: UserHomeService,
  ) {}

  // GET MUSIC GENRES
  // GET /api/v1/user/home/music-genres

  @Get('music-genres')
  async getMusicGenres() {
    return this.userHomeService.getMusicGenres();
  }

  // GET LANGUAGES
  // GET /api/v1/user/home/languages

  @Get('languages')
  async getLanguages() {
    return this.userHomeService.getLanguages();
  }
}

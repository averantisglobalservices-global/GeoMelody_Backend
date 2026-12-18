
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  JwtAuthGuard,
  Permissions,
  PermissionsGuard,
} from '@geomelody/auth';

import { CreateLanguageDto } from '../dto/create-language.dto';
import { UpdateLanguageDto } from '../dto/update-language.dto';
import { UpdateLanguageStatusDto } from '../dto/language-query.dto';
import { LanguagesService } from '../services/languages.service';

@Controller('api/v1/admin/languages')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class LanguagesController {
  constructor(
    private readonly languagesService: LanguagesService,
  ) {}

  @Get()
  @Permissions('LANGUAGE_VIEW')
  async findAll() {
    const languages = await this.languagesService.findAll();

    return {
      success: true,
      message: 'Languages fetched successfully',
      data: languages,
    };
  }

  @Get(':id')
  @Permissions('LANGUAGE_VIEW')
  async findOne(@Param('id') id: string) {
    return this.languagesService.findOne(id);
  }

  @Post()
  @Permissions('LANGUAGE_CREATE')
  async create(@Body() dto: CreateLanguageDto) {
    return this.languagesService.create(dto);
  }

  @Patch(':id')
  @Permissions('LANGUAGE_UPDATE')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateLanguageDto,
  ) {
    return this.languagesService.update(id, dto);
  }

  @Patch(':id/status')
  @Permissions('LANGUAGE_STATUS_UPDATE')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateLanguageStatusDto,
  ) {
    return this.languagesService.updateStatus(
      id,
      dto.status,
    );
  }

  @Delete(':id')
  @Permissions('LANGUAGE_DELETE')
  async remove(@Param('id') id: string) {
    return this.languagesService.remove(id);
  }
}

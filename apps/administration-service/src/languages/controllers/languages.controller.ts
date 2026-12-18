import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

import { StorageService } from '@geomelody/storage';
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
    private readonly storageService: StorageService,
  ) {}

  @Get()
  @Permissions('LANGUAGE_VIEW')
  async findAll() {
    const languages = await this.languagesService.findAll();

    const data = languages.map((language) => ({
      ...language,
      image: language.image
        ? this.storageService.getUrl(language.image)
        : null,
    }));

    return {
      success: true,
      message: 'Languages fetched successfully',
      data,
    };
  }

  @Get(':id')
  @Permissions('LANGUAGE_VIEW')
  async findOne(@Param('id') id: string) {
    const language = await this.languagesService.findOne(id);

    return {
      success: true,
      message: 'Language fetched successfully',
      data: {
        ...language,
        image: language.image
          ? this.storageService.getUrl(language.image)
          : null,
      },
    };
  }

  @Post()
  @Permissions('LANGUAGE_CREATE')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
    }),
  )
  async create(
    @Body() dto: CreateLanguageDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    let imageKey: string | undefined;

    if (file) {
      imageKey = await this.storageService.upload(file, 'languages');
    }

    try {
      const language = await this.languagesService.create(dto, imageKey);

      return {
        success: true,
        message: 'Language created successfully',
        data: {
          ...language,
          image: language.image
            ? this.storageService.getUrl(language.image)
            : null,
        },
      };
    } catch (error) {
      if (imageKey) {
        await this.storageService.delete(imageKey);
      }

      throw error;
    }
  }

  @Patch(':id')
  @Permissions('LANGUAGE_UPDATE')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
    }),
  )
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateLanguageDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    let imageKey: string | undefined;

    if (file) {
      imageKey = await this.storageService.upload(file, 'languages');
    }

    try {
      const language = await this.languagesService.update(
        id,
        dto,
        imageKey,
      );

      return {
        success: true,
        message: 'Language updated successfully',
        data: {
          ...language,
          image: language.image
            ? this.storageService.getUrl(language.image)
            : null,
        },
      };
    } catch (error) {
      if (imageKey) {
        await this.storageService.delete(imageKey);
      }

      throw error;
    }
  }

  @Patch(':id/status')
  @Permissions('LANGUAGE_STATUS_UPDATE')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateLanguageStatusDto,
  ) {
    const language = await this.languagesService.updateStatus(
      id,
      dto.status,
    );

    return {
      success: true,
      message: 'Language status updated successfully',
      data: language,
    };
  }

  @Delete(':id')
  @Permissions('LANGUAGE_DELETE')
  async remove(@Param('id') id: string) {
    const language = await this.languagesService.remove(id);

    return {
      success: true,
      message: 'Language deleted successfully',
      data: language,
    };
  }
}
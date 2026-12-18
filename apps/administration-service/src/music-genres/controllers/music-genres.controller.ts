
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

import { CreateMusicGenreDto } from '../dto/create-music-genre.dto';
import { UpdateMusicGenreDto } from '../dto/update-music-genre.dto';
import { UpdateMusicGenreStatusDto } from '../dto/update-music-genre-status.dto';
import { MusicGenresService } from '../services/music-genres.service';

@Controller('api/v1/admin/music-genres')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class MusicGenresController {
  constructor(
    private readonly musicGenresService: MusicGenresService,
    private readonly storageService: StorageService,
  ) {}

  // Get all music genres
  @Get()
  @Permissions('MUSIC_GENRE_VIEW')
  async findAll() {
    const musicGenres = await this.musicGenresService.findAll();

    const data = musicGenres.map((musicGenre) => ({
      ...musicGenre,
      image: musicGenre.image
        ? this.storageService.getUrl(musicGenre.image)
        : null,
    }));

    return {
      success: true,
      message: 'Music genres fetched successfully',
      data,
    };
  }

  // Get music genre by ID
  @Get(':id')
  @Permissions('MUSIC_GENRE_VIEW')
  async findOne(@Param('id') id: string) {
    const musicGenre = await this.musicGenresService.findOne(id);

    const data = {
      ...musicGenre,
      image: musicGenre.image
        ? this.storageService.getUrl(musicGenre.image)
        : null,
    };

    return {
      success: true,
      message: 'Music genre fetched successfully',
      data,
    };
  }

  // Create music genre
  @Post()
  @Permissions('MUSIC_GENRE_CREATE')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
    }),
  )
  async create(
    @Body() dto: CreateMusicGenreDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    let imageKey: string | undefined;

    if (file) {
      imageKey = await this.storageService.upload(file, 'music-genres');
    }

    try {
      const musicGenre = await this.musicGenresService.create(dto, imageKey);

      const data = {
        ...musicGenre,
        image: musicGenre.image
          ? this.storageService.getUrl(musicGenre.image)
          : null,
      };

      return {
        success: true,
        message: 'Music genre created successfully',
        data,
      };
    } catch (error) {
      // Remove newly uploaded image if database creation fails.
      if (imageKey) {
        await this.storageService.delete(imageKey);
      }

      throw error;
    }
  }

  // Update music genre
  @Patch(':id')
  @Permissions('MUSIC_GENRE_UPDATE')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
    }),
  )
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateMusicGenreDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    let imageKey: string | undefined;

    if (file) {
      imageKey = await this.storageService.upload(file, 'music-genres');
    }

    try {
      const musicGenre = await this.musicGenresService.update(
        id,
        dto,
        imageKey,
      );

      const data = {
        ...musicGenre,
        image: musicGenre.image
          ? this.storageService.getUrl(musicGenre.image)
          : null,
      };

      return {
        success: true,
        message: 'Music genre updated successfully',
        data,
      };
    } catch (error) {
      // Remove newly uploaded image if database update fails.
      if (imageKey) {
        await this.storageService.delete(imageKey);
      }

      throw error;
    }
  }

  // Update music genre status
  @Patch(':id/status')
  @Permissions('MUSIC_GENRE_STATUS_UPDATE')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateMusicGenreStatusDto,
  ) {
    const result = await this.musicGenresService.updateStatus(
      id,
      dto.status,
    );

    const data = {
      ...result,
      ...(result && 'image' in result
        ? {
            image: result.image
              ? this.storageService.getUrl(result.image)
              : null,
          }
        : {}),
    };

    return {
      success: true,
      message: 'Music genre status updated successfully',
      data,
    };
  }

  // Delete music genre
  @Delete(':id')
  @Permissions('MUSIC_GENRE_DELETE')
  async remove(@Param('id') id: string) {
    const result = await this.musicGenresService.remove(id);

    return {
      success: true,
      message: 'Music genre deleted successfully',
      data: result,
    };
  }
}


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

import { CreateArtistRoleDto } from '../dto/create-artist-role.dto';
import { UpdateArtistRoleDto } from '../dto/update-artist-role.dto';
import { UpdateArtistRoleStatusDto } from '../dto/update-artist-role-status.dto';
import { ArtistRolesService } from '../services/artist-roles.service';

@Controller('api/v1/admin/artist-roles')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ArtistRolesController {
  constructor(
    private readonly artistRolesService: ArtistRolesService,
    private readonly storageService: StorageService,
  ) {}

  /**
   * Get all artist roles
   */
  @Get()
  @Permissions('ARTIST_ROLE_VIEW')
  async findAll() {
    const artistRoles = await this.artistRolesService.findAll();

    const data = artistRoles.map((artistRole) => ({
      ...artistRole,
      image: artistRole.image
        ? this.storageService.getUrl(artistRole.image)
        : null,
    }));

    return {
      success: true,
      message: 'Artist roles fetched successfully',
      data,
    };
  }

  /**
   * Get one artist role
   */
  @Get(':id')
  @Permissions('ARTIST_ROLE_VIEW')
  async findOne(@Param('id') id: string) {
    const artistRole = await this.artistRolesService.findOne(id);

    const data = {
      ...artistRole,
      image: artistRole.image
        ? this.storageService.getUrl(artistRole.image)
        : null,
    };

    return {
      success: true,
      message: 'Artist role fetched successfully',
      data,
    };
  }

  /**
   * Create artist role
   */
  @Post()
  @Permissions('ARTIST_ROLE_CREATE')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
    }),
  )
  async create(
    @Body() dto: CreateArtistRoleDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    let imageKey: string | undefined;

    if (file) {
      imageKey = await this.storageService.upload(
        file,
        'artist-roles',
      );
    }

    try {
      const artistRole = await this.artistRolesService.create(
        dto,
        imageKey,
      );

      const data = {
        ...artistRole,
        image: artistRole.image
          ? this.storageService.getUrl(artistRole.image)
          : null,
      };

      return {
        success: true,
        message: 'Artist role created successfully',
        data,
      };
    } catch (error) {
      // Remove uploaded image if database creation fails.
      if (imageKey) {
        await this.storageService.delete(imageKey);
      }

      throw error;
    }
  }

  /**
   * Update artist role
   */
  @Patch(':id')
  @Permissions('ARTIST_ROLE_UPDATE')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
    }),
  )
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateArtistRoleDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    let imageKey: string | undefined;

    if (file) {
      imageKey = await this.storageService.upload(
        file,
        'artist-roles',
      );
    }

    try {
      const artistRole = await this.artistRolesService.update(
        id,
        dto,
        imageKey,
      );

      const data = {
        ...artistRole,
        image: artistRole.image
          ? this.storageService.getUrl(artistRole.image)
          : null,
      };

      return {
        success: true,
        message: 'Artist role updated successfully',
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

  /**
   * Activate / deactivate artist role
   */
  @Patch(':id/status')
  @Permissions('ARTIST_ROLE_STATUS_UPDATE')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateArtistRoleStatusDto,
  ) {
    const result = await this.artistRolesService.updateStatus(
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
      message: 'Artist role status updated successfully',
      data,
    };
  }

  /**
   * Soft delete artist role
   */
  @Delete(':id')
  @Permissions('ARTIST_ROLE_DELETE')
  async remove(@Param('id') id: string) {
    const result = await this.artistRolesService.remove(id);

    return {
      success: true,
      message: 'Artist role deleted successfully',
      data: result,
    };
  }
}

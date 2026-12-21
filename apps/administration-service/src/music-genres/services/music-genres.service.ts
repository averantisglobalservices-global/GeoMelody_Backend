import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DatabaseService } from '@geomelody/database';
import { StorageService } from '@geomelody/storage';

import { CreateMusicGenreDto } from '../dto/create-music-genre.dto';
import { UpdateMusicGenreDto } from '../dto/update-music-genre.dto';

@Injectable()
export class MusicGenresService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly storageService: StorageService,
  ) {}

  async findAll() {
    return this.databaseService.musicGenre.findMany({
      where: {
        deletedAt: null,
      },
      orderBy: [
        {
          sortOrder: 'asc',
        },
        {
          createdAt: 'desc',
        },
      ],
    });
  }

  async findOne(id: string) {
    const musicGenre = await this.databaseService.musicGenre.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });

    if (!musicGenre) {
      throw new NotFoundException('Music genre not found');
    }

    return musicGenre;
  }


async create(
  dto: CreateMusicGenreDto,
  image?: string,
) {
  const name = dto.name.trim();
  const code = this.normalizeCode(name);

  // Check duplicate music genre name.
  const existingName =
    await this.databaseService.musicGenre.findFirst({
      where: {
        name: {
          equals: name,
          mode: 'insensitive',
        },
        deletedAt: null,
      },
    });

  if (existingName) {
    throw new ConflictException(
      'Music genre name already exists',
    );
  }

  // Check whether the generated code already exists.
  const existingCode =
    await this.databaseService.musicGenre.findUnique({
      where: { code },
    });

  if (existingCode) {
    throw new ConflictException(
      'Generated music genre code already exists. Please use a different name.',
    );
  }

  return this.databaseService.musicGenre.create({
    data: {
      name,
      code,
      image: image ?? null,
      status: 1,
      sortOrder: dto.sortOrder ?? 0,
    },
  });
}


  

async update(
  id: string,
  dto: UpdateMusicGenreDto,
  image?: string,
) {
  const musicGenre =
    await this.databaseService.musicGenre.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });

  if (!musicGenre) {
    throw new NotFoundException('Music genre not found');
  }

  const name =
    dto.name !== undefined
      ? dto.name.trim()
      : musicGenre.name;

  // Generate code automatically when the name changes.
  const code =
    dto.name !== undefined
      ? this.normalizeCode(name)
      : musicGenre.code;

  // Check duplicate name.
  if (
    dto.name !== undefined &&
    name.toLowerCase() !== musicGenre.name.toLowerCase()
  ) {
    const existingName =
      await this.databaseService.musicGenre.findFirst({
        where: {
          name: {
            equals: name,
            mode: 'insensitive',
          },
          deletedAt: null,
          NOT: {
            id: musicGenre.id,
          },
        },
      });

    if (existingName) {
      throw new ConflictException(
        'Music genre name already exists',
      );
    }
  }

  // Check duplicate generated code.
  if (code !== musicGenre.code) {
    const existingCode =
      await this.databaseService.musicGenre.findUnique({
        where: {
          code,
        },
      });

    if (existingCode) {
      throw new ConflictException(
        'Generated music genre code already exists. Please use a different name.',
      );
    }
  }

  const updatedMusicGenre =
    await this.databaseService.musicGenre.update({
      where: {
        id: musicGenre.id,
      },
      data: {
        ...(dto.name !== undefined && {
          name,
          code,
        }),

        ...(dto.sortOrder !== undefined && {
          sortOrder: dto.sortOrder,
        }),

        ...(image !== undefined && {
          image,
        }),
      },
    });

  // Delete previous image after successful database update.
  if (
    image !== undefined &&
    musicGenre.image &&
    musicGenre.image !== image
  ) {
    try {
      await this.storageService.delete(musicGenre.image);
    } catch (error) {
      console.error(
        'Failed to delete old music genre image:',
        error,
      );
    }
  }

  return updatedMusicGenre;
}


  async updateStatus(
    id: string,
    status: number,
  ) {
    const musicGenre =
      await this.databaseService.musicGenre.findFirst({
        where: {
          id,
          deletedAt: null,
        },
      });

    if (!musicGenre) {
      throw new NotFoundException(
        'Music genre not found',
      );
    }

    return this.databaseService.musicGenre.update({
      where: {
        id: musicGenre.id,
      },
      data: {
        status,
      },
    });
  }

  async remove(id: string) {
    const musicGenre =
      await this.databaseService.musicGenre.findFirst({
        where: {
          id,
          deletedAt: null,
        },
      });

    if (!musicGenre) {
      throw new NotFoundException(
        'Music genre not found',
      );
    }

    /*
     * Soft delete the database record.
     *
     * We intentionally do not immediately delete the image
     * here. Keeping the file allows recovery/audit and gives us
     * the option to implement permanent cleanup later.
     */
    return this.databaseService.musicGenre.update({
      where: {
        id: musicGenre.id,
      },
      data: {
        deletedAt: new Date(),
        status: 0,
      },
    });
  }

  private normalizeCode(code: string): string {
    return code
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '_');
  }
}
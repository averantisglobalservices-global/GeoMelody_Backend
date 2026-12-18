import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DatabaseService } from '@geomelody/database';
import { StorageService } from '@geomelody/storage';

import { CreateLanguageDto } from '../dto/create-language.dto';
import { UpdateLanguageDto } from '../dto/update-language.dto';

@Injectable()
export class LanguagesService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly storageService: StorageService,
  ) {}

  async findAll() {
    return this.databaseService.language.findMany({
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
    const language = await this.databaseService.language.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });

    if (!language) {
      throw new NotFoundException('Language not found');
    }

    return language;
  }

  async create(dto: CreateLanguageDto, image?: string) {
    const code = this.normalizeCode(dto.code);

    const existingLanguage =
      await this.databaseService.language.findUnique({
        where: {
          code,
        },
      });

    if (existingLanguage) {
      throw new ConflictException('Language code already exists');
    }
    const name = dto.name.trim();

      const existingName = await this.databaseService.language.findUnique({
        where: { name },
      });

      if (existingName) {
        throw new ConflictException('Language name already exists');
      }

    return this.databaseService.language.create({
      data: {
        name,
        code,
        image: image ?? null,
        status: 1,
        sortOrder: dto.sortOrder !== undefined
        ? Number(dto.sortOrder)
        : 0,
      },
    });
  }

  async update(id: string, dto: UpdateLanguageDto, image?: string) {
  const language = await this.databaseService.language.findFirst({
    where: {
      id,
      deletedAt: null,
    },
  });

  if (!language) {
    throw new NotFoundException('Language not found');
  }

  let code: string | undefined;
  let name: string | undefined;

  // Check unique language code
  if (dto.code !== undefined) {
    code = this.normalizeCode(dto.code);

    if (code !== language.code) {
      const existingLanguage =
        await this.databaseService.language.findUnique({
          where: { code },
        });

      if (existingLanguage) {
        throw new ConflictException('Language code already exists');
      }
    }
  }

  // Check unique language name
  if (dto.name !== undefined) {
    name = dto.name.trim();

    if (name !== language.name) {
      const existingName =
        await this.databaseService.language.findUnique({
          where: { name },
        });

      if (existingName) {
        throw new ConflictException('Language name already exists');
      }
    }
  }

  const updatedLanguage = await this.databaseService.language.update({
    where: {
      id: language.id,
    },
    data: {
      ...(name !== undefined && {
        name,
      }),

      ...(code !== undefined && {
        code,
      }),

      ...(dto.sortOrder !== undefined && {
        sortOrder: Number(dto.sortOrder),
      }),

      ...(image !== undefined && {
        image,
      }),
    },
  });

  // Delete previous image only after successful database update.
  if (
    image !== undefined &&
    language.image &&
    language.image !== image
  ) {
    try {
      await this.storageService.delete(language.image);
    } catch (error) {
      console.error('Failed to delete old language image:', error);
    }
  }

  return updatedLanguage;
}

  async updateStatus(id: string, status: number) {
    const language = await this.databaseService.language.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });

    if (!language) {
      throw new NotFoundException('Language not found');
    }

    return this.databaseService.language.update({
      where: {
        id: language.id,
      },
      data: {
        status,
      },
    });
  }

  async remove(id: string) {
    const language = await this.databaseService.language.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });

    if (!language) {
      throw new NotFoundException('Language not found');
    }

    return this.databaseService.language.update({
      where: {
        id: language.id,
      },
      data: {
        deletedAt: new Date(),
        status: 0,
      },
    });
  }

  private normalizeCode(code: string): string {
    return code.trim().toUpperCase().replace(/\s+/g, '_');
  }
}
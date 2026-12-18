
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DatabaseService } from '@geomelody/database';

import { CreateLanguageDto } from '../dto/create-language.dto';
import { UpdateLanguageDto } from '../dto/update-language.dto';

@Injectable()
export class LanguagesService {
  constructor(
    private readonly databaseService: DatabaseService,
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
    const language =
      await this.databaseService.language.findFirst({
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

  async create(dto: CreateLanguageDto) {
    const code = this.normalizeCode(dto.code);

    const existingLanguage =
      await this.databaseService.language.findUnique({
        where: {
          code,
        },
      });

    if (existingLanguage) {
      throw new ConflictException(
        'Language code already exists',
      );
    }

    return this.databaseService.language.create({
      data: {
        name: dto.name.trim(),
        code,
        status: 1,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  async update(
    id: string,
    dto: UpdateLanguageDto,
  ) {
    const language =
      await this.databaseService.language.findFirst({
        where: {
          id,
          deletedAt: null,
        },
      });

    if (!language) {
      throw new NotFoundException('Language not found');
    }

    let code: string | undefined;

    if (dto.code !== undefined) {
      code = this.normalizeCode(dto.code);

      if (code !== language.code) {
        const existingLanguage =
          await this.databaseService.language.findUnique({
            where: {
              code,
            },
          });

        if (existingLanguage) {
          throw new ConflictException(
            'Language code already exists',
          );
        }
      }
    }

    return this.databaseService.language.update({
      where: {
        id: language.id,
      },
      data: {
        ...(dto.name !== undefined && {
          name: dto.name.trim(),
        }),

        ...(code !== undefined && {
          code,
        }),

        ...(dto.sortOrder !== undefined && {
          sortOrder: dto.sortOrder,
        }),
      },
    });
  }

  async updateStatus(
    id: string,
    status: number,
  ) {
    const language =
      await this.databaseService.language.findFirst({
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
    const language =
      await this.databaseService.language.findFirst({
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
    return code
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '_');
  }
}

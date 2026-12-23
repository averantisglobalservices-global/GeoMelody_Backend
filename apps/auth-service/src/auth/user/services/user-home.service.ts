
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '@geomelody/database';
import { StorageService } from '@geomelody/storage';


@Injectable()
export class UserHomeService {
  constructor(
    private readonly database: DatabaseService,
    private readonly storageService: StorageService,
  ) {}

  // GET ACTIVE MUSIC GENRES
  async getMusicGenres() {
    const musicGenres =
      await this.database.musicGenre.findMany({
        where: {
          status: 1,
          deletedAt: null,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

    return {
    success: true,
    message: 'Music genres retrieved successfully.',
    data: musicGenres.map((musicGenre) => ({
      ...musicGenre,
      image: musicGenre.image
        ? this.storageService.getUrl(musicGenre.image)
        : null,
    })),
  };
  }

  // GET ACTIVE LANGUAGES
  async getLanguages() {
    const languages =
      await this.database.language.findMany({
        where: {
          status: 1,
          deletedAt: null,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

    return {
    success: true,
    message: 'Languages retrieved successfully.',
    data: languages.map((language) => ({
      ...language,
      image: language.image
        ? this.storageService.getUrl(language.image)
        : null,
    })),
  };
  }
}

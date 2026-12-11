import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'fs';
import { extname, join, resolve } from 'path';
import type { Request, Response } from 'express';
import { ParsedLyrics, parseLyrics } from './lrc.util';
import { playerHtml } from './track-test.player';

// ⚠️ TESTING ONLY: no auth guard. Protect or remove before production.

type UploadedFile = {
  fieldname: string;
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

interface TrackMeta {
  id: string;
  title: string;
  audioFile: string;
  audioMime: string;
  sizeBytes: number;
  lyricsFile: string | null;
  lyrics: ParsedLyrics;
  createdAt: string;
}

const AUDIO_EXT = ['.mp3', '.m4a', '.aac', '.wav', '.ogg', '.flac'];
const LYRICS_EXT = ['.lrc', '.txt'];
const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Read at request time, so the value set in main.ts / .env is used.
function uploadRoot(): string {
  return resolve(process.env.STORAGE_UPLOAD_ROOT ?? 'apps/artist-service/uploads', 'test-tracks');
}

@Controller('artist/test-track')
export class TrackTestController {
  /** POST multipart/form-data: audio (file, required), lyrics (file, optional), title (text, optional) */
  @Post('upload')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'audio', maxCount: 1 },
        { name: 'lyrics', maxCount: 1 },
      ],
      {
        limits: { fileSize: 30 * 1024 * 1024 }, // 30 MB per file
        fileFilter: (_req, file, cb) => {
          const ext = extname(file.originalname).toLowerCase();
          const allowed = file.fieldname === 'audio' ? AUDIO_EXT : LYRICS_EXT;
          if (!allowed.includes(ext)) {
            return cb(
              new BadRequestException(`${file.fieldname}: "${ext}" not allowed. Use ${allowed.join(', ')}`),
              false,
            );
          }
          cb(null, true);
        },
      },
    ),
  )
  upload(
    @UploadedFiles() files: { audio?: UploadedFile[]; lyrics?: UploadedFile[] },
    @Body('title') title: string | undefined,
    @Req() req: Request,
  ) {
    const audio = files?.audio?.[0];
    if (!audio) throw new BadRequestException('audio file is required');
    const lyricsUpload = files.lyrics?.[0];

    const id = randomUUID();
    const dir = join(uploadRoot(), id);
    mkdirSync(dir, { recursive: true });

    const audioFile = 'audio' + extname(audio.originalname).toLowerCase();
    writeFileSync(join(dir, audioFile), audio.buffer);

    let lyricsFile: string | null = null;
    let lyrics: ParsedLyrics = { synced: false, lines: [] };
    if (lyricsUpload) {
      lyricsFile = 'lyrics' + extname(lyricsUpload.originalname).toLowerCase();
      writeFileSync(join(dir, lyricsFile), lyricsUpload.buffer);
      lyrics = parseLyrics(lyricsUpload.buffer.toString('utf8'));
    }

    const meta: TrackMeta = {
      id,
      title: title?.trim() || audio.originalname,
      audioFile,
      audioMime: audio.mimetype,
      sizeBytes: audio.size,
      lyricsFile,
      lyrics,
      createdAt: new Date().toISOString(),
    };
    writeFileSync(join(dir, 'meta.json'), JSON.stringify(meta, null, 2));

    return this.view(meta, req);
  }

  /** List every uploaded test track */
  @Get()
  list(@Req() req: Request) {
    const root = uploadRoot();
    if (!existsSync(root)) return [];
    return readdirSync(root)
      .filter((id) => ID_RE.test(id) && existsSync(join(root, id, 'meta.json')))
      .map((id) => this.view(this.load(id), req))
      .map(({ lyrics, ...rest }) => ({ ...rest, lyricLines: lyrics.lines.length, synced: lyrics.synced }));
  }

  /** Full JSON for one track, including parsed lyrics */
  @Get(':id')
  get(@Param('id') id: string, @Req() req: Request) {
    return this.view(this.load(id), req);
  }

  /** Streams the audio file (supports seeking via Range requests) */
  @Get(':id/audio')
  audio(@Param('id') id: string, @Res() res: Response) {
    const meta = this.load(id);
    res.type(meta.audioMime);
    res.sendFile(join(uploadRoot(), id, meta.audioFile));
  }

  /** Browser test page: plays the audio and highlights synced lyrics */
  @Get(':id/player')
  player(@Param('id') id: string, @Res() res: Response) {
    this.load(id);
    res.type('html').send(playerHtml(id));
  }

  private load(id: string): TrackMeta {
    if (!ID_RE.test(id)) throw new NotFoundException('Track not found');
    const file = join(uploadRoot(), id, 'meta.json');
    if (!existsSync(file)) throw new NotFoundException('Track not found');
    return JSON.parse(readFileSync(file, 'utf8')) as TrackMeta;
  }

  private view(meta: TrackMeta, req: Request) {
    const base = `${req.protocol}://${req.get('host')}/artist/test-track/${meta.id}`;
    return { ...meta, audioUrl: `${base}/audio`, playerUrl: `${base}/player` };
  }
}

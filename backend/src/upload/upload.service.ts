import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import type {} from 'multer';

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

@Injectable()
export class UploadService {
  private readonly coversDir = join(process.cwd(), 'uploads', 'covers');

  async saveCover(file: Express.Multer.File): Promise<string> {
    if (!file.buffer?.length) {
      throw new BadRequestException('Обложка не должна быть пустой');
    }

    if (file.buffer.length > MAX_IMAGE_SIZE) {
      throw new BadRequestException('Размер обложки не должен превышать 2 МБ');
    }

    const { fileTypeFromBuffer } = await import('file-type');
    const detectedType = await fileTypeFromBuffer(file.buffer);
    const extension = detectedType
      ? IMAGE_EXTENSIONS[detectedType.mime]
      : undefined;

    if (!extension) {
      throw new BadRequestException(
        'Допустимы только изображения JPEG, PNG и WebP',
      );
    }

    const fileName = `${randomUUID()}${extension}`;

    await mkdir(this.coversDir, { recursive: true });
    await writeFile(join(this.coversDir, fileName), file.buffer, { flag: 'wx' });

    return `/uploads/covers/${fileName}`;
  }

  async readCover(
    coverPath: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const filePath = this.resolveCoverPath(coverPath);
    const contentType = Object.entries(IMAGE_EXTENSIONS).find(
      ([, extension]) => extension === extname(filePath),
    )![0];

    try {
      return {
        buffer: await readFile(filePath),
        contentType,
      };
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        throw new NotFoundException('Обложка не найдена');
      }

      throw error;
    }
  }

  async removeCover(coverPath: string): Promise<void> {
    const filePath = this.resolveCoverPath(coverPath);

    try {
      await unlink(filePath);
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        return;
      }

      throw error;
    }
  }

  private resolveCoverPath(coverPath: string): string {
    const match =
      /^\/uploads\/covers\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp))$/.exec(
        coverPath,
      );

    if (!match) {
      throw new BadRequestException('Некорректный путь обложки');
    }

    return join(this.coversDir, match[1]);
  }
}

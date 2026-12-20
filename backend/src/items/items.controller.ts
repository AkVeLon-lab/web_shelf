import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseFilePipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  StreamableFile,
  UnauthorizedException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiConflictResponse,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { AuthGuard } from '../auth/guards/auth.guard';
import type { AuthRequest } from '../auth/guards/auth.guard';
import { CreateItemDto } from './create-item.dto';
import { ItemsService } from './items.service';
import { ItemsQueryDto } from './items-query.dto';
import { UpdateItemDto } from './update-item.dto';

@ApiTags('Вещи')
@ApiBearerAuth()
@ApiExtraModels(CreateItemDto)
@UseGuards(AuthGuard)
@Controller('items')
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @ApiOperation({
    summary: 'Свои вещи: поиск, фильтры и постраничный вывод',
  })
  @Header('Cache-Control', 'private, no-store')
  @Get()
  findAllOwn(@Req() request: AuthRequest, @Query() query: ItemsQueryDto) {
    if (!request.user) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    return this.itemsService.findAllOwn(request.user.sub, query);
  }

  @ApiOperation({
    summary: 'Полка пользователя: доступна владельцу и принятым друзьям',
  })
  @Header('Cache-Control', 'private, no-store')
  @Get('users/:ownerId')
  findAllVisible(
    @Req() request: AuthRequest,
    @Param('ownerId', ParseIntPipe) ownerId: number,
    @Query() query: ItemsQueryDto,
  ) {
    if (!request.user) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    return this.itemsService.findAllVisible(request.user.sub, ownerId, query);
  }

  @ApiOperation({ summary: 'Карточка своей вещи или вещи друга' })
  @Header('Cache-Control', 'private, no-store')
  @Get(':id')
  findOneVisible(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    if (!request.user) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    return this.itemsService.findOneVisible(request.user.sub, id);
  }

  @ApiOperation({
    summary: 'Редактирование своей вещи, включая количество экземпляров',
    description:
      'Обложка не меняется. Уменьшение количества проверяет максимальную ' +
      'одновременную занятость сегодня и во всём будущем, включая невозвращённые просрочки.',
  })
  @ApiConflictResponse({
    description: 'Новое количество недостаточно для существующих обязательств',
  })
  @Patch(':id')
  updateOwn(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateItemDto,
  ) {
    if (!request.user) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    return this.itemsService.updateOwn(request.user.sub, id, dto);
  }

  @ApiOperation({
    summary: 'Снять свою вещь с полки',
    description:
      'Заполняет archived_at и сразу отменяет все pending-запросы этой вещи ' +
      'в одной транзакции. Подтверждённые брони, выдачи, история и обложка сохраняются. ' +
      'Заёмщик видит cancelled в своих договорённостях.',
  })
  @ApiNoContentResponse({ description: 'Вещь снята с полки' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  archiveOwn(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    if (!request.user) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    return this.itemsService.archiveOwn(request.user.sub, id);
  }

  @ApiOperation({ summary: 'Обложка своей вещи или вещи друга' })
  @ApiProduces('image/jpeg', 'image/png', 'image/webp')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @Get(':id/cover')
  async findCoverVisible(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    if (!request.user) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    const { buffer, contentType } = await this.itemsService.findCoverVisible(
      request.user.sub,
      id,
    );

    return new StreamableFile(buffer, {
      type: contentType,
      disposition: 'inline',
      length: buffer.length,
    });
  }

  @ApiOperation({ summary: 'Добавление вещи с обложкой' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      allOf: [
        { $ref: getSchemaPath(CreateItemDto) },
        {
          type: 'object',
          required: ['cover'],
          properties: {
            cover: {
              type: 'string',
              format: 'binary',
              description: 'JPEG, PNG или WebP, до 2 МБ',
            },
          },
        },
      ],
    },
  })
  @Post()
  @UseInterceptors(
    FileInterceptor('cover', {
      storage: memoryStorage(),
      limits: {
        fileSize: 2 * 1024 * 1024,
        files: 1,
        fields: 5,
        fieldSize: 4096,
      },
    }),
  )
  create(
    @Req() request: AuthRequest,
    @Body() dto: CreateItemDto,
    @UploadedFile(new ParseFilePipe({ fileIsRequired: true }))
    cover: Express.Multer.File,
  ) {
    if (!request.user) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    return this.itemsService.create(request.user.sub, dto, cover);
  }
}

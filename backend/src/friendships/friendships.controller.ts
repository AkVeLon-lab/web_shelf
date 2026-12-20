import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/guards/auth.guard';
import type { AuthRequest } from '../auth/guards/auth.guard';
import { CreateFriendshipDto } from './create-friendship.dto';
import { FriendshipProfileDto } from './friendship-profile.dto';
import { FriendshipsService } from './friendships.service';
import { SearchUserDto } from './search-user.dto';

@ApiTags('Дружба')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('friendships')
export class FriendshipsController {
  constructor(private readonly friendshipsService: FriendshipsService) {}

  @ApiOperation({ summary: 'Поиск пользователя по точному email' })
  @Get('search')
  searchUser(@Query() query: SearchUserDto) {
    return this.friendshipsService.searchUser(query.email);
  }

  @ApiOperation({ summary: 'Краткий профиль и отношения с пользователем' })
  @ApiOkResponse({ type: FriendshipProfileDto })
  @Header('Cache-Control', 'private, no-store')
  @Get('users/:userId')
  findProfile(
    @Req() request: AuthRequest,
    @Param('userId', ParseIntPipe) userId: number,
  ) {
    return this.friendshipsService.findProfile(this.userId(request), userId);
  }

  @ApiOperation({
    summary: 'Свои друзья, входящие и исходящие заявки, включая отклонённые',
  })
  @Get()
  findAllOwn(@Req() request: AuthRequest) {
    return this.friendshipsService.findAllOwn(this.userId(request));
  }

  @ApiOperation({ summary: 'Отправить заявку в друзья' })
  @Post()
  create(@Req() request: AuthRequest, @Body() dto: CreateFriendshipDto) {
    return this.friendshipsService.create(
      this.userId(request),
      dto.receiver_id,
    );
  }

  @ApiOperation({ summary: 'Принять входящую заявку' })
  @Patch(':id/accept')
  accept(@Req() request: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.friendshipsService.accept(this.userId(request), id);
  }

  @ApiOperation({ summary: 'Отклонить входящую заявку' })
  @Patch(':id/reject')
  reject(@Req() request: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.friendshipsService.reject(this.userId(request), id);
  }

  @ApiOperation({
    summary: 'Отменить исходящую заявку или удалить дружбу',
    description:
      'Заявку отменяет отправитель; дружбу может удалить любой участник. ' +
      'Сведения о выдачах не удаляются.',
  })
  @ApiNoContentResponse({ description: 'Заявка или дружба удалена' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  remove(@Req() request: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.friendshipsService.remove(this.userId(request), id);
  }

  private userId(request: AuthRequest): number {
    if (!request.user) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    return request.user.sub;
  }
}

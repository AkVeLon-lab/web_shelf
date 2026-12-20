import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UsersService } from '../users/users.service';
import { AuthGuard } from './guards/auth.guard';
import type { AuthRequest } from './guards/auth.guard';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

@ApiTags('Аутентификация')

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}


  @ApiOperation({ summary: 'Регистрация пользователя' })
  @Post('register')
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @ApiOperation({ summary: 'Вход и получение JWT' })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @ApiOperation({ summary: 'Получение своего профиля' })
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Get('profile')
  @UseGuards(AuthGuard)
  @Get('profile')
  profile(@Req() request: AuthRequest) {
    if (!request.user) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    return this.usersService.findById(request.user.sub);
  }
}
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UniqueConstraintError } from 'sequelize';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { JwtService } from '@nestjs/jwt';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    // bcrypt учитывает максимум 72 байта, а не символа.
    if (Buffer.byteLength(dto.password, 'utf8') > 72) {
      throw new BadRequestException('Пароль превышает 72 байта');
    }

    if (await this.usersService.existsByEmail(dto.email)) {
      throw new ConflictException('Этот email уже зарегистрирован');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    let userId: number;

    try {
      const user = await this.usersService.create({
        full_name: dto.full_name,
        email: dto.email,
        password: passwordHash,
      });

      userId = user.id;
    } catch (error) {
      // Защита от одновременной регистрации одного email.
      if (error instanceof UniqueConstraintError) {
        throw new ConflictException('Этот email уже зарегистрирован');
      }

      throw error;
    }

    return this.usersService.findById(userId);
  }

  async login(dto: LoginDto) {
  if (Buffer.byteLength(dto.password, 'utf8') > 72) {
    throw new UnauthorizedException('Неверный email или пароль');
  }

  const user = await this.usersService.findByEmailWithPassword(dto.email);

  if (!user || !(await bcrypt.compare(dto.password, user.password))) {
    throw new UnauthorizedException('Неверный email или пароль');
  }

  return {
    access_token: await this.jwtService.signAsync({
      sub: user.id,
    }),
  };
}
}
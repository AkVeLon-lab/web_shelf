import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

export interface AuthRequest extends Request {
  user?: {
    sub: number;
  };
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const parts = request.headers.authorization?.split(' ');

    if (parts?.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    try {
      const payload = await this.jwtService.verifyAsync(parts[1]);

      if (!Number.isSafeInteger(payload.sub) || payload.sub <= 0) {
        throw new Error('Некорректный ID пользователя');
      }

      request.user = { sub: payload.sub };
    } catch {
      throw new UnauthorizedException(
        'Недействительный или просроченный токен',
      );
    }

    return true;
  }
}
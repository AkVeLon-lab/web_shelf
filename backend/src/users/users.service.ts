import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { User } from './user.model';

interface CreateUserData {
  full_name: string;
  email: string;
  password: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
  ) {}

  // Хеш пароля нужен только для проверки при входе.
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.userModel.findOne({
      where: { email },
    });
  }

  async existsByEmail(email: string): Promise<boolean> {
    const count = await this.userModel.count({
      where: { email },
    });

    return count > 0;
  }

  // Данные для ответа клиенту — без хеша пароля.
  async findById(id: number): Promise<User> {
    const user = await this.userModel.findByPk(id, {
      attributes: ['id', 'full_name', 'email', 'avatar_path'],
    });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    return user;
  }

  // Принимает уже захешированный пароль.
  create(data: CreateUserData): Promise<User> {
    return this.userModel.create({
      full_name: data.full_name,
      email: data.email,
      password: data.password,
    });
  }
}
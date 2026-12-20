import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import type { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { User } from '../users/user.model';
import { Friendship, FriendshipStatus } from './friendship.model';
import type { FriendshipProfileDto } from './friendship-profile.dto';

@Injectable()
export class FriendshipsService {
  constructor(
    @InjectModel(Friendship)
    private readonly friendshipModel: typeof Friendship,
    @InjectModel(User)
    private readonly userModel: typeof User,
    private readonly sequelize: Sequelize,
  ) {}

  async searchUser(email: string): Promise<User> {
    const user = await this.userModel.findOne({
      where: { email },
      attributes: ['id', 'full_name', 'email'],
    });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    return user;
  }

  async findProfile(
    viewerId: number,
    profileId: number,
  ): Promise<FriendshipProfileDto> {
    const user = await this.userModel.findByPk(profileId, {
      attributes: ['id', 'full_name'],
    });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    if (viewerId === profileId) {
      return {
        user: { id: user.id, full_name: user.full_name },
        relationship: { id: null, status: 'self', direction: null },
        can_view_shelf: true,
      };
    }

    const friendship = await this.friendshipModel.findOne({
      where: this.pairWhere(viewerId, profileId),
      attributes: ['id', 'sender_id', 'receiver_id', 'status'],
    });

    return {
      user: { id: user.id, full_name: user.full_name },
      relationship: {
        id: friendship?.id ?? null,
        status: friendship?.status ?? 'none',
        direction:
          friendship?.status === FriendshipStatus.PENDING
            ? friendship.sender_id === viewerId
              ? 'outgoing'
              : 'incoming'
            : null,
      },
      can_view_shelf: friendship?.status === FriendshipStatus.ACCEPTED,
    };
  }

  async isAcceptedFriend(
    userId: number,
    otherUserId: number,
  ): Promise<boolean> {
    const count = await this.friendshipModel.count({
      where: {
        ...this.pairWhere(userId, otherUserId),
        status: FriendshipStatus.ACCEPTED,
      },
    });

    return count > 0;
  }

  findAllOwn(userId: number): Promise<Friendship[]> {
    return this.friendshipModel.findAll({
      where: {
        [Op.or]: [{ sender_id: userId }, { receiver_id: userId }],
      },
      include: [
        {
          model: User,
          as: 'sender',
          attributes: ['id', 'full_name', 'email'],
        },
        {
          model: User,
          as: 'receiver',
          attributes: ['id', 'full_name', 'email'],
        },
      ],
      order: [['id', 'DESC']],
    });
  }

  async create(senderId: number, receiverId: number): Promise<Friendship> {
    if (senderId === receiverId) {
      throw new BadRequestException('Нельзя отправить заявку самому себе');
    }

    return this.sequelize.transaction(async (transaction) => {
      // Блокируем существующие строки пользователей: блокировка отсутствующей
      // заявки не защитила бы от двух одновременных INSERT. Общий порядок
      // блокировок также используется при встречных заявках.
      for (const id of [senderId, receiverId].sort((a, b) => a - b)) {
        const user = await this.userModel.findByPk(id, {
          attributes: ['id'],
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        if (!user) {
          if (id === senderId) {
            throw new UnauthorizedException(
              'Пользователь больше не существует',
            );
          }

          throw new NotFoundException('Получатель заявки не найден');
        }
      }

      const existing = await this.friendshipModel.findOne({
        where: this.pairWhere(senderId, receiverId),
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (existing?.status === FriendshipStatus.ACCEPTED) {
        throw new ConflictException('Вы уже друзья');
      }

      if (existing?.status === FriendshipStatus.PENDING) {
        throw new ConflictException('Между пользователями уже есть заявка');
      }

      if (existing) {
        return existing.update(
          {
            sender_id: senderId,
            receiver_id: receiverId,
            status: FriendshipStatus.PENDING,
          },
          { transaction },
        );
      }

      return this.friendshipModel.create(
        {
          sender_id: senderId,
          receiver_id: receiverId,
          status: FriendshipStatus.PENDING,
        },
        { transaction },
      );
    });
  }

  accept(userId: number, friendshipId: number): Promise<Friendship> {
    return this.respond(userId, friendshipId, FriendshipStatus.ACCEPTED);
  }

  reject(userId: number, friendshipId: number): Promise<Friendship> {
    return this.respond(userId, friendshipId, FriendshipStatus.REJECTED);
  }

  async remove(userId: number, friendshipId: number): Promise<void> {
    await this.sequelize.transaction(async (transaction) => {
      const friendship = await this.findOwnForUpdate(
        userId,
        friendshipId,
        transaction,
      );

      if (
        friendship.status === FriendshipStatus.PENDING &&
        friendship.sender_id !== userId
      ) {
        throw new ForbiddenException(
          'Отменить заявку может только отправитель; получатель может отклонить её',
        );
      }

      if (friendship.status === FriendshipStatus.REJECTED) {
        throw new ConflictException('Заявка уже отклонена');
      }

      // Удаляется только связь дружбы; вещи и договорённости не затрагиваются.
      await friendship.destroy({ transaction });
    });
  }

  private async respond(
    userId: number,
    friendshipId: number,
    status: FriendshipStatus.ACCEPTED | FriendshipStatus.REJECTED,
  ): Promise<Friendship> {
    return this.sequelize.transaction(async (transaction) => {
      const friendship = await this.findOwnForUpdate(
        userId,
        friendshipId,
        transaction,
      );

      if (friendship.receiver_id !== userId) {
        throw new ForbiddenException(
          'Ответить на заявку может только получатель',
        );
      }

      if (friendship.status !== FriendshipStatus.PENDING) {
        throw new ConflictException('Заявка больше не ожидает ответа');
      }

      return friendship.update({ status }, { transaction });
    });
  }

  private pairWhere(firstId: number, secondId: number) {
    return {
      [Op.or]: [
        { sender_id: firstId, receiver_id: secondId },
        { sender_id: secondId, receiver_id: firstId },
      ],
    };
  }

  private async findOwnForUpdate(
    userId: number,
    friendshipId: number,
    transaction: Transaction,
  ): Promise<Friendship> {
    const friendship = await this.friendshipModel.findOne({
      where: {
        id: friendshipId,
        [Op.or]: [{ sender_id: userId }, { receiver_id: userId }],
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!friendship) {
      throw new NotFoundException('Заявка или дружба не найдена');
    }

    return friendship;
  }
}

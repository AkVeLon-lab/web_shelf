import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { Friendship } from './friendship.model';
import { FriendshipsController } from './friendships.controller';
import { FriendshipsService } from './friendships.service';

@Module({
  imports: [SequelizeModule.forFeature([Friendship]), UsersModule, AuthModule],
  controllers: [FriendshipsController],
  providers: [FriendshipsService],
  exports: [SequelizeModule, FriendshipsService],
})
export class FriendshipsModule {}

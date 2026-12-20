import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AuthModule } from '../auth/auth.module';
import { CategoriesModule } from '../categories/categories.module';
import { FriendshipsModule } from '../friendships/friendships.module';
import { Loan } from '../loans/loan.model';
import { LoanLifecycleModule } from '../loans/loan-lifecycle.module';
import { UploadModule } from '../upload/upload.module';
import { Item } from './item.model';
import { ItemsController } from './items.controller';
import { ItemsService } from './items.service';

@Module({
  imports: [
    SequelizeModule.forFeature([Item, Loan]),
    CategoriesModule,
    UploadModule,
    AuthModule,
    FriendshipsModule,
    LoanLifecycleModule,
  ],
  controllers: [ItemsController],
  providers: [ItemsService],
  exports: [SequelizeModule],
})
export class ItemsModule {}

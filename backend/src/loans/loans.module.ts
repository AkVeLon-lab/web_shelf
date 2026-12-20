import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AuthModule } from '../auth/auth.module';
import { FriendshipsModule } from '../friendships/friendships.module';
import { Item } from '../items/item.model';
import { Loan } from './loan.model';
import { LoanLifecycleModule } from './loan-lifecycle.module';
import { LoansController } from './loans.controller';
import { LoansService } from './loans.service';

@Module({
  imports: [
    SequelizeModule.forFeature([Loan, Item]),
    AuthModule,
    FriendshipsModule,
    LoanLifecycleModule,
  ],
  controllers: [LoansController],
  providers: [LoansService],
  exports: [SequelizeModule],
})
export class LoansModule {}

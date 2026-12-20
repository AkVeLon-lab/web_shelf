import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Item } from '../items/item.model';
import { LoanLifecycleService } from './loan-lifecycle.service';
import { LoanLifecycleTask } from './loan-lifecycle.task';
import { Loan } from './loan.model';

@Module({
  imports: [SequelizeModule.forFeature([Loan, Item])],
  providers: [LoanLifecycleService, LoanLifecycleTask],
  exports: [LoanLifecycleService],
})
export class LoanLifecycleModule {}

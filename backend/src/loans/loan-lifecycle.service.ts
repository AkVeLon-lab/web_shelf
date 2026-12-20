import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Item } from '../items/item.model';
import { planLoanLifecycle } from './loan-lifecycle';
import { Loan, LoanStatus } from './loan.model';

const openStatuses = [
  LoanStatus.PENDING,
  LoanStatus.CONFIRMED,
  LoanStatus.AWAITING_RESPONSE,
  LoanStatus.ACTIVE,
];

export interface LoanLifecycleSnapshot {
  loans: Loan[];
  waitingIds: ReadonlySet<number>;
  now: Date;
}

@Injectable()
export class LoanLifecycleService {
  constructor(
    @InjectModel(Loan) private readonly loanModel: typeof Loan,
    @InjectModel(Item) private readonly itemModel: typeof Item,
    private readonly sequelize: Sequelize,
  ) {}

  // Вызывается только после блокировки item FOR UPDATE.
  async reconcileLocked(
    item: Pick<Item, 'id' | 'total_quantity'>,
    transaction: Transaction,
    now?: Date,
    previouslyWaiting: ReadonlySet<number> = new Set<number>(),
  ): Promise<LoanLifecycleSnapshot> {
    const loans = await this.loanModel.findAll({
      where: {
        item_id: item.id,
        status: { [Op.in]: openStatuses },
        returned_at: null,
      },
      order: [['id', 'ASC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const processingAt = now ?? new Date();
    const plan = planLoanLifecycle(
      loans,
      item.total_quantity,
      processingAt,
      previouslyWaiting,
    );
    const byId = new Map(loans.map((loan) => [loan.id, loan]));

    for (const change of plan.changes) {
      const loan = byId.get(change.id);
      if (!loan)
        throw new Error('Договорённость потеряна при расчёте переходов');
      await loan.update(
        {
          status: change.status,
          response_deadline_at: change.response_deadline_at,
        },
        { transaction },
      );
    }

    return { loans, waitingIds: plan.waitingIds, now: processingAt };
  }

  async findOpenItemIds(): Promise<number[]> {
    const loans = await this.loanModel.findAll({
      attributes: ['item_id'],
      where: {
        status: { [Op.in]: openStatuses },
        returned_at: null,
      },
      group: ['item_id'],
      order: [['item_id', 'ASC']],
      raw: true,
    });
    return loans.map((loan) => loan.item_id);
  }

  async refreshItem(itemId: number): Promise<void> {
    await this.sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
      async (transaction) => {
        const item = await this.itemModel.findByPk(itemId, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (item) await this.reconcileLocked(item, transaction);
      },
    );
  }

  async refreshForUser(userId: number): Promise<void> {
    const loans = await this.loanModel.findAll({
      attributes: ['item_id'],
      where: {
        status: { [Op.in]: openStatuses },
        returned_at: null,
        [Op.or]: [{ borrower_id: userId }, { '$item.owner_id$': userId }],
      },
      include: [{ model: Item, as: 'item', attributes: [], required: true }],
    });
    const itemIds = [...new Set(loans.map((loan) => loan.item_id))].sort(
      (a, b) => a - b,
    );
    for (const itemId of itemIds) {
      await this.refreshItem(itemId);
    }
  }
}

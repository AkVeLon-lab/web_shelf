import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import type { Includeable } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Friendship, FriendshipStatus } from '../friendships/friendship.model';
import { Item } from '../items/item.model';
import { User } from '../users/user.model';
import { CreateLoanDto } from './create-loan.dto';
import { maxLoanOccupancy } from './loan-availability';
import {
  loanDateAt,
  loanDayStart,
  ownerResponseDeadline,
  validateNewLoanPeriod,
} from './loan-dates';
import { LoanLifecycleService } from './loan-lifecycle.service';
import type { LoanLifecycleSnapshot } from './loan-lifecycle.service';
import type { LoanResponseDto, LoansPageDto } from './loan-response.dto';
import { Loan, LoanStatus } from './loan.model';
import { LoanRole, LoansQueryDto } from './loans-query.dto';

@Injectable()
export class LoansService {
  constructor(
    @InjectModel(Loan)
    private readonly loanModel: typeof Loan,
    @InjectModel(Item)
    private readonly itemModel: typeof Item,
    @InjectModel(Friendship)
    private readonly friendshipModel: typeof Friendship,
    private readonly sequelize: Sequelize,
    private readonly loanLifecycle: LoanLifecycleService,
  ) {}

  async create(
    borrowerId: number,
    dto: CreateLoanDto,
  ): Promise<LoanResponseDto> {
    validateNewLoanPeriod(dto.issued_at, dto.due_at, new Date());

    return this.sequelize.transaction(async (transaction) => {
      // Общий порядок для операций бронирования: сначала карточка вещи.
      // UPDATE при архивировании также ждёт эту блокировку.
      const item = await this.itemModel.findOne({
        where: { id: dto.item_id, archived_at: null },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!item) {
        throw new NotFoundException('Вещь не найдена или недоступна');
      }

      if (item.owner_id === borrowerId) {
        throw new BadRequestException('Нельзя бронировать собственную вещь');
      }

      // Блокировка принятой связи не даёт удалить дружбу между проверкой
      // доступа и сохранением запроса. Для чтения старых договорённостей
      // эта проверка не используется.
      const friendship = await this.friendshipModel.findOne({
        where: {
          status: FriendshipStatus.ACCEPTED,
          [Op.or]: [
            { sender_id: borrowerId, receiver_id: item.owner_id },
            { sender_id: item.owner_id, receiver_id: borrowerId },
          ],
        },
        attributes: ['id'],
        transaction,
        lock: transaction.LOCK.SHARE,
      });

      if (!friendship) {
        throw new NotFoundException('Вещь не найдена или недоступна');
      }

      await this.loanLifecycle.reconcileLocked(item, transaction);

      // Пока ждали блокировок, в Иркутске могли начаться новые сутки.
      const createdAt = new Date();
      validateNewLoanPeriod(dto.issued_at, dto.due_at, createdAt);

      const loan = await this.loanModel.create(
        {
          borrower_id: borrowerId,
          item_id: item.id,
          issued_at: dto.issued_at,
          due_at: dto.due_at,
          returned_at: null,
          status: LoanStatus.PENDING,
          confirmed_at: null,
          response_deadline_at: ownerResponseDeadline(dto.issued_at, createdAt),
        },
        { transaction },
      );

      return this.findOneForParticipant(borrowerId, loan.id, transaction);
    });
  }

  async findAllOwn(
    userId: number,
    query: LoansQueryDto,
  ): Promise<LoansPageDto> {
    const { role, status, page, limit } = query;
    await this.loanLifecycle.refreshForUser(userId);
    const where = {
      ...this.participantWhere(userId, role),
      ...(status !== undefined ? { status } : {}),
    };

    const { rows, count } = await this.loanModel.findAndCountAll({
      attributes: this.loanAttributes(),
      where,
      include: this.loanIncludes(),
      order: [['id', 'DESC']],
      limit,
      offset: (page - 1) * limit,
      // Все связи здесь BelongsTo, строки не размножаются. Фильтр
      // $item.owner_id$ должен применяться к JOIN до пагинации.
      subQuery: false,
    });

    return {
      items: rows.map((loan) => this.toResponse(loan)),
      total: count,
      page,
      limit,
      pages: Math.ceil(count / limit),
    };
  }

  async findOneOwn(userId: number, loanId: number): Promise<LoanResponseDto> {
    const visible = await this.findOneForParticipant(userId, loanId);
    await this.loanLifecycle.refreshItem(visible.item_id);
    return this.findOneForParticipant(userId, loanId);
  }

  confirm(ownerId: number, loanId: number): Promise<LoanResponseDto> {
    return this.changeLoan(ownerId, loanId, async (loan, item, transaction) => {
      this.assertOwner(ownerId, item);
      this.assertPendingAnswerable(loan, new Date());

      if (item.archived_at !== null) {
        throw new ConflictException(
          'Нельзя подтвердить новый запрос на вещь, снятую с полки',
        );
      }

      const commitments = await this.loanModel.findAll({
        attributes: ['issued_at', 'due_at', 'returned_at', 'status'],
        where: {
          item_id: item.id,
          id: { [Op.ne]: loan.id },
          returned_at: null,
          status: {
            [Op.in]: [
              LoanStatus.CONFIRMED,
              LoanStatus.AWAITING_RESPONSE,
              LoanStatus.ACTIVE,
            ],
          },
          issued_at: { [Op.lte]: loan.due_at },
          [Op.or]: [
            { due_at: { [Op.gte]: loan.issued_at } },
            // Берём также выдачи без пересечения плановых дат:
            // если возврат уже просрочен, экземпляр всё ещё занят.
            { status: LoanStatus.ACTIVE },
          ],
        },
        transaction,
      });

      // Проверяем срок ещё раз после запроса: ответ мог истечь, а местная
      // дата смениться во время ожидания БД.
      const now = new Date();
      this.assertPendingAnswerable(loan, now);
      const occupied = maxLoanOccupancy(
        commitments,
        loan.issued_at,
        loan.due_at,
        now,
      );

      if (occupied >= item.total_quantity) {
        throw new ConflictException(
          'Нет свободного экземпляра на весь запрошенный период',
        );
      }

      await loan.update(
        {
          status: LoanStatus.CONFIRMED,
          confirmed_at: now,
          response_deadline_at: null,
        },
        { transaction },
      );
    });
  }

  reject(ownerId: number, loanId: number): Promise<LoanResponseDto> {
    return this.changeLoan(ownerId, loanId, async (loan, item, transaction) => {
      this.assertOwner(ownerId, item);
      this.assertPendingAnswerable(loan, new Date());

      await loan.update(
        { status: LoanStatus.REJECTED, response_deadline_at: null },
        { transaction },
      );
    });
  }

  cancel(borrowerId: number, loanId: number): Promise<LoanResponseDto> {
    return this.changeLoan(
      borrowerId,
      loanId,
      async (loan, _item, transaction, snapshot) => {
        if (loan.borrower_id !== borrowerId) {
          throw new ForbiddenException(
            'Отменить запрос или бронь может только заёмщик',
          );
        }

        const started =
          snapshot.now.getTime() >= loanDayStart(loan.issued_at).getTime();
        const ordinary =
          !started &&
          [LoanStatus.PENDING, LoanStatus.CONFIRMED].includes(loan.status);
        const delayed =
          started &&
          ((loan.status === LoanStatus.CONFIRMED &&
            snapshot.waitingIds.has(loan.id)) ||
            (loan.status === LoanStatus.AWAITING_RESPONSE &&
              loan.response_deadline_at !== null &&
              snapshot.now.getTime() < loan.response_deadline_at.getTime()));
        if ((!ordinary && !delayed) || loan.returned_at !== null) {
          throw new ConflictException(
            'Можно отменить будущую бронь или ещё не выданную бронь, задержанную предыдущим заёмщиком',
          );
        }

        await loan.update(
          { status: LoanStatus.CANCELLED, response_deadline_at: null },
          { transaction },
        );
      },
    );
  }

  returnLoan(ownerId: number, loanId: number): Promise<LoanResponseDto> {
    return this.changeLoan(
      ownerId,
      loanId,
      async (loan, item, transaction, snapshot) => {
        this.assertOwner(ownerId, item);
        if (loan.status !== LoanStatus.ACTIVE || loan.returned_at !== null) {
          throw new ConflictException(
            'Подтвердить, что вещь вернули, можно только для текущей выдачи',
          );
        }
        await loan.update(
          {
            status: LoanStatus.RETURNED,
            returned_at: loanDateAt(snapshot.now),
            response_deadline_at: null,
          },
          { transaction },
        );
      },
    );
  }

  acceptRemaining(
    borrowerId: number,
    loanId: number,
  ): Promise<LoanResponseDto> {
    return this.changeLoan(
      borrowerId,
      loanId,
      async (loan, _item, transaction, snapshot) => {
        if (loan.borrower_id !== borrowerId) {
          throw new ForbiddenException(
            'Принять оставшийся срок может только заёмщик',
          );
        }
        if (
          loan.status !== LoanStatus.AWAITING_RESPONSE ||
          loan.returned_at !== null ||
          loan.response_deadline_at === null ||
          snapshot.now.getTime() >= loan.response_deadline_at.getTime() ||
          loan.issued_at > loanDateAt(snapshot.now) ||
          loan.due_at < loanDateAt(snapshot.now)
        ) {
          throw new ConflictException(
            'Нет действующего предложения оставшегося срока',
          );
        }
        await loan.update(
          { status: LoanStatus.ACTIVE, response_deadline_at: null },
          { transaction },
        );
      },
    );
  }

  private assertOwner(userId: number, item: Item): void {
    if (item.owner_id !== userId) {
      throw new ForbiddenException('Действие доступно только владельцу вещи');
    }
  }

  private assertPendingAnswerable(loan: Loan, now: Date): void {
    if (loan.status !== LoanStatus.PENDING || loan.returned_at !== null) {
      throw new ConflictException('Запрос больше не ожидает ответа владельца');
    }

    if (
      loan.response_deadline_at === null ||
      !Number.isFinite(loan.response_deadline_at.getTime()) ||
      now.getTime() >= loan.response_deadline_at.getTime() ||
      now.getTime() >= loanDayStart(loan.issued_at).getTime()
    ) {
      throw new ConflictException('Срок ответа на запрос истёк');
    }
  }

  private async changeLoan(
    userId: number,
    loanId: number,
    change: (
      loan: Loan,
      item: Item,
      transaction: Transaction,
      snapshot: LoanLifecycleSnapshot,
    ) => Promise<void>,
  ): Promise<LoanResponseDto> {
    this.assertLoanId(loanId);

    return this.sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
      async (transaction) => {
        // Этот запрос только узнаёт ID вещи и предварительно проверяет
        // участие. Состояние из него не используется для изменения.
        const locator = await this.loanModel.findOne({
          attributes: ['id', 'item_id'],
          where: { id: loanId, ...this.participantWhere(userId) },
          include: [
            { model: Item, as: 'item', attributes: [], required: true },
          ],
          transaction,
        });

        if (!locator) {
          throw new NotFoundException('Договорённость не найдена');
        }

        // Во всех конкурирующих операциях сначала блокируем одну и ту же
        // карточку, затем договорённость. JOIN при блокировке не нужен.
        const item = await this.itemModel.findOne({
          where: { id: locator.item_id },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        if (!item) {
          throw new NotFoundException('Договорённость не найдена');
        }

        const loan = await this.loanModel.findOne({
          where: { id: loanId, item_id: item.id },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        if (
          !loan ||
          (loan.borrower_id !== userId && item.owner_id !== userId)
        ) {
          throw new NotFoundException('Договорённость не найдена');
        }

        const snapshot = await this.loanLifecycle.reconcileLocked(
          item,
          transaction,
        );
        const current =
          snapshot.loans.find((entry) => entry.id === loan.id) ?? loan;
        await change(current, item, transaction, snapshot);
        await this.loanLifecycle.reconcileLocked(
          item,
          transaction,
          snapshot.now,
          snapshot.waitingIds,
        );
        return this.findOneForParticipant(userId, loan.id, transaction);
      },
    );
  }

  private assertLoanId(loanId: number): void {
    if (!Number.isInteger(loanId) || loanId < 1 || loanId > 2147483647) {
      throw new NotFoundException('Договорённость не найдена');
    }
  }

  private async findOneForParticipant(
    userId: number,
    loanId: number,
    transaction?: Transaction,
  ): Promise<LoanResponseDto> {
    this.assertLoanId(loanId);

    const loan = await this.loanModel.findOne({
      attributes: this.loanAttributes(),
      where: { id: loanId, ...this.participantWhere(userId) },
      include: this.loanIncludes(),
      ...(transaction ? { transaction } : {}),
    });

    if (!loan) {
      throw new NotFoundException('Договорённость не найдена');
    }

    return this.toResponse(loan);
  }

  private participantWhere(userId: number, role?: LoanRole) {
    if (role === LoanRole.BORROWER) {
      return { borrower_id: userId };
    }

    if (role === LoanRole.OWNER) {
      return { '$item.owner_id$': userId };
    }

    return {
      [Op.or]: [{ borrower_id: userId }, { '$item.owner_id$': userId }],
    };
  }

  private loanAttributes(): string[] {
    return [
      'id',
      'borrower_id',
      'item_id',
      'issued_at',
      'due_at',
      'returned_at',
      'status',
      'confirmed_at',
      'response_deadline_at',
    ];
  }

  private loanIncludes(): Includeable[] {
    // Нет фильтра archived_at или текущей дружбы: участие в договорённости
    // даёт доступ к ней независимо от доступности полки.
    return [
      {
        model: User,
        as: 'borrower',
        attributes: ['id', 'full_name'],
        required: true,
      },
      {
        model: Item,
        as: 'item',
        attributes: ['id', 'owner_id', 'title', 'item_type', 'archived_at'],
        required: true,
        include: [
          {
            model: User,
            as: 'owner',
            attributes: ['id', 'full_name'],
            required: true,
          },
        ],
      },
    ];
  }

  private toResponse(loan: Loan): LoanResponseDto {
    const today = loanDateAt(new Date());
    const active =
      loan.status === LoanStatus.ACTIVE && loan.returned_at === null;
    return {
      id: loan.id,
      borrower_id: loan.borrower_id,
      item_id: loan.item_id,
      issued_at: loan.issued_at,
      due_at: loan.due_at,
      returned_at: loan.returned_at,
      status: loan.status,
      confirmed_at: loan.confirmed_at,
      response_deadline_at: loan.response_deadline_at,
      is_waiting_for_return:
        loan.status === LoanStatus.CONFIRMED &&
        loan.issued_at <= today &&
        loan.due_at >= today,
      is_overdue: active && loan.due_at < today,
      return_due_today: active && loan.due_at === today,
      borrower: {
        id: loan.borrower.id,
        full_name: loan.borrower.full_name,
      },
      item: {
        id: loan.item.id,
        owner_id: loan.item.owner_id,
        title: loan.item.title,
        item_type: loan.item.item_type,
        archived_at: loan.item.archived_at,
        owner: {
          id: loan.item.owner.id,
          full_name: loan.item.owner.full_name,
        },
      },
    };
  }
}

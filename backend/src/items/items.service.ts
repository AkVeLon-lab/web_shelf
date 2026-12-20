import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import type {} from 'multer';
import { Op, Transaction } from 'sequelize';
import type { WhereOptions } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Category } from '../categories/category.model';
import { FriendshipsService } from '../friendships/friendships.service';
import { maxRemainingLoanOccupancy } from '../loans/loan-availability';
import { LoanLifecycleService } from '../loans/loan-lifecycle.service';
import { Loan, LoanStatus } from '../loans/loan.model';
import { UploadService } from '../upload/upload.service';
import { CreateItemDto } from './create-item.dto';
import { Item } from './item.model';
import { ItemsQueryDto } from './items-query.dto';
import { UpdateItemDto } from './update-item.dto';

@Injectable()
export class ItemsService {
  private readonly logger = new Logger(ItemsService.name);

  constructor(
    @InjectModel(Item)
    private readonly itemModel: typeof Item,

    @InjectModel(Category)
    private readonly categoryModel: typeof Category,

    private readonly uploadService: UploadService,
    private readonly friendshipsService: FriendshipsService,
    @InjectModel(Loan)
    private readonly loanModel: typeof Loan,
    private readonly sequelize: Sequelize,
    private readonly loanLifecycle: LoanLifecycleService,
  ) {}

  async create(
    ownerId: number,
    dto: CreateItemDto,
    cover: Express.Multer.File,
  ): Promise<Item> {
    const category = await this.categoryModel.findByPk(dto.category_id);

    if (!category) {
      throw new BadRequestException('Указанный жанр не существует');
    }

    const coverPath = await this.uploadService.saveCover(cover);

    try {
      return await this.itemModel.create({
        owner_id: ownerId,
        category_id: dto.category_id,
        title: dto.title,
        item_type: dto.item_type,
        total_quantity: dto.total_quantity,
        year: dto.year ?? null,
        cover_path: coverPath,
        archived_at: null,
      });
    } catch (error) {
      try {
        await this.uploadService.removeCover(coverPath);
      } catch (cleanupError) {
        this.logger.error(
          'Не удалось удалить обложку после ошибки создания вещи',
          cleanupError instanceof Error
            ? cleanupError.stack
            : String(cleanupError),
        );
      }

      throw error;
    }
  }

  async findOneOwn(
    ownerId: number,
    itemId: number,
    transaction?: Transaction,
  ): Promise<Item> {
    const item = await this.itemModel.findOne({
      where: {
        id: itemId,
        owner_id: ownerId,
        archived_at: null,
      },
      ...(transaction ? { transaction, lock: transaction.LOCK.UPDATE } : {}),
    });

    if (!item) {
      throw new NotFoundException('Вещь не найдена');
    }

    return item;
  }

  async findOneVisible(viewerId: number, itemId: number): Promise<Item> {
    const item = await this.itemModel.findOne({
      where: {
        id: itemId,
        archived_at: null,
      },
    });

    if (!item || !(await this.canViewShelf(viewerId, item.owner_id))) {
      throw new NotFoundException('Вещь не найдена');
    }

    return item;
  }

  async updateOwn(
    ownerId: number,
    itemId: number,
    dto: UpdateItemDto,
  ): Promise<Item> {
    return this.sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
      async (transaction) => {
        const item = await this.findOneOwn(ownerId, itemId, transaction);
        const snapshot = await this.loanLifecycle.reconcileLocked(
          item,
          transaction,
        );

        if (dto.category_id !== undefined) {
          const category = await this.categoryModel.findByPk(dto.category_id, {
            transaction,
          });

          if (!category) {
            throw new BadRequestException('Указанный жанр не существует');
          }
        }

        if (
          dto.total_quantity !== undefined &&
          dto.total_quantity < item.total_quantity
        ) {
          const commitments = await this.loanModel.findAll({
            attributes: ['issued_at', 'due_at', 'returned_at', 'status'],
            where: {
              item_id: item.id,
              returned_at: null,
              status: {
                [Op.in]: [
                  LoanStatus.CONFIRMED,
                  LoanStatus.AWAITING_RESPONSE,
                  LoanStatus.ACTIVE,
                ],
              },
            },
            transaction,
          });
          const required = maxRemainingLoanOccupancy(commitments, new Date());

          if (dto.total_quantity < required) {
            throw new ConflictException(
              `Нельзя уменьшить количество: для текущих выдач и подтверждённых броней нужно не менее ${required} экземпляров`,
            );
          }
        }

        const changes: Partial<
          Pick<
            Item,
            'title' | 'category_id' | 'item_type' | 'year' | 'total_quantity'
          >
        > = {};

        if (dto.title !== undefined) changes.title = dto.title;
        if (dto.category_id !== undefined)
          changes.category_id = dto.category_id;
        if (dto.item_type !== undefined) changes.item_type = dto.item_type;
        if (dto.year !== undefined) changes.year = dto.year;
        if (dto.total_quantity !== undefined) {
          changes.total_quantity = dto.total_quantity;
        }

        if (Object.keys(changes).length === 0) {
          return item;
        }

        const [count, rows] = await this.itemModel.update(changes, {
          where: {
            id: itemId,
            owner_id: ownerId,
            archived_at: null,
          },
          returning: true,
          transaction,
        });

        if (count === 0) {
          throw new NotFoundException('Вещь не найдена');
        }

        await this.loanLifecycle.reconcileLocked(
          rows[0],
          transaction,
          snapshot.now,
          snapshot.waitingIds,
        );
        return rows[0];
      },
    );
  }

  async archiveOwn(ownerId: number, itemId: number): Promise<void> {
    await this.sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
      async (transaction) => {
        // Тот же порядок, что у confirm/cancel: вещь → договорённости.
        // Создание запроса также сначала блокирует эту карточку.
        const item = await this.findOneOwn(ownerId, itemId, transaction);
        await this.loanLifecycle.reconcileLocked(item, transaction);
        const [count] = await this.itemModel.update(
          { archived_at: new Date() },
          {
            where: {
              id: itemId,
              owner_id: ownerId,
              archived_at: null,
            },
            transaction,
          },
        );

        if (count === 0) {
          throw new NotFoundException('Вещь не найдена');
        }

        await this.loanModel.update(
          { status: LoanStatus.CANCELLED, response_deadline_at: null },
          {
            where: { item_id: item.id, status: LoanStatus.PENDING },
            transaction,
          },
        );
      },
    );
  }

  async findCoverVisible(viewerId: number, itemId: number) {
    const item = await this.findOneVisible(viewerId, itemId);
    return this.uploadService.readCover(item.cover_path);
  }

  findAllOwn(ownerId: number, query: ItemsQueryDto) {
    return this.findAllForOwner(ownerId, query);
  }

  async findAllVisible(
    viewerId: number,
    ownerId: number,
    query: ItemsQueryDto,
  ) {
    if (!(await this.canViewShelf(viewerId, ownerId))) {
      throw new NotFoundException('Полка не найдена');
    }

    return this.findAllForOwner(ownerId, query);
  }

  private async canViewShelf(
    viewerId: number,
    ownerId: number,
  ): Promise<boolean> {
    return (
      viewerId === ownerId ||
      this.friendshipsService.isAcceptedFriend(viewerId, ownerId)
    );
  }

  private async findAllForOwner(ownerId: number, query: ItemsQueryDto) {
    const { search, category_id, item_type, page, limit } = query;
    const where: WhereOptions = {
      owner_id: ownerId,
      archived_at: null,
    };

    if (category_id !== undefined) {
      where.category_id = category_id;
    }

    if (item_type !== undefined) {
      where.item_type = item_type;
    }

    if (search) {
      where.title = { [Op.iLike]: `%${search}%` };
    }

    const { rows, count } = await this.itemModel.findAndCountAll({
      where,
      order: [['id', 'DESC']],
      limit,
      offset: (page - 1) * limit,
    });

    return {
      items: rows,
      total: count,
      page,
      limit,
      pages: Math.ceil(count / limit),
    };
  }
}

import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { Item } from '../items/item.model';
import { User } from '../users/user.model';

export enum LoanStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  AWAITING_RESPONSE = 'awaiting_response',
  ACTIVE = 'active',
  RETURNED = 'returned',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled',
}

@Table({
  tableName: 'loans',
  timestamps: false,
  validate: {
    validPeriod(this: Loan) {
      if (this.issued_at && this.due_at && this.due_at < this.issued_at) {
        throw new Error('Дата возврата не может быть раньше даты начала');
      }
    },
  },
})
export class Loan extends Model {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;

  @ForeignKey(() => User)
  @Column({ type: DataType.INTEGER, allowNull: false })
  declare borrower_id: number;

  @ForeignKey(() => Item)
  @Column({ type: DataType.INTEGER, allowNull: false })
  declare item_id: number;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  declare issued_at: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  declare due_at: string;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  declare returned_at: string | null;

  @Column({
    type: DataType.ENUM(...Object.values(LoanStatus)),
    allowNull: false,
    defaultValue: LoanStatus.PENDING,
    validate: { isIn: [Object.values(LoanStatus)] },
  })
  declare status: LoanStatus;

  @Column({ type: DataType.DATE, allowNull: true })
  declare confirmed_at: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  declare response_deadline_at: Date | null;

  @BelongsTo(() => User, {
    foreignKey: 'borrower_id',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  declare borrower: User;

  @BelongsTo(() => Item, {
    foreignKey: 'item_id',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  declare item: Item;
}

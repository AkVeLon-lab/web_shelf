import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  HasMany,
  Model,
  Table,
} from 'sequelize-typescript';
import { Category } from '../categories/category.model';
import { Loan } from '../loans/loan.model';
import { User } from '../users/user.model';

export enum ItemType {
  BOOK = 'book',
  MOVIE = 'movie',
}

@Table({ tableName: 'items', timestamps: false })
export class Item extends Model {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;

  @ForeignKey(() => User)
  @Column({ type: DataType.INTEGER, allowNull: false })
  declare owner_id: number;

  @ForeignKey(() => Category)
  @Column({ type: DataType.INTEGER, allowNull: false })
  declare category_id: number;

  @Column({ type: DataType.STRING(200), allowNull: false })
  declare title: string;

  @Column({
    type: DataType.ENUM(...Object.values(ItemType)),
    allowNull: false,
    validate: { isIn: [Object.values(ItemType)] },
  })
  declare item_type: ItemType;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    validate: { isInt: true, min: 1 },
  })
  declare total_quantity: number;

  @Column({ type: DataType.STRING(255), allowNull: false })
  declare cover_path: string;

  @Column({ type: DataType.SMALLINT, allowNull: true })
  declare year: number | null;

  @Column({ type: DataType.DATE, allowNull: true })
  declare archived_at: Date | null;

  @BelongsTo(() => User, {
    foreignKey: 'owner_id',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  declare owner: User;

  @BelongsTo(() => Category, {
    foreignKey: 'category_id',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  declare category: Category;

  @HasMany(() => Loan, {
    foreignKey: 'item_id',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  declare loans: Loan[];
}

import { Column, DataType, HasMany, Model, Table } from 'sequelize-typescript';
import { Friendship } from '../friendships/friendship.model';
import { Item } from '../items/item.model';
import { Loan } from '../loans/loan.model';

@Table({
  tableName: 'users',
  timestamps: false,
})
export class User extends Model {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;

  @Column({
    type: DataType.STRING(100),
    allowNull: false,
  })
  declare full_name: string;

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  declare password: string;

  @Column({
    type: DataType.STRING(150),
    allowNull: false,
    unique: true,
  })
  declare email: string;

  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare avatar_path: string | null;

  @HasMany(() => Item, {
    foreignKey: 'owner_id',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  declare items: Item[];

  @HasMany(() => Loan, {
    foreignKey: 'borrower_id',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  declare loans: Loan[];

  @HasMany(() => Friendship, {
    foreignKey: 'sender_id',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  declare sent_friendships: Friendship[];

  @HasMany(() => Friendship, {
    foreignKey: 'receiver_id',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  declare received_friendships: Friendship[];
}

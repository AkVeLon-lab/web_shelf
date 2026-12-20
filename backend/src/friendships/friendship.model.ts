import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { User } from '../users/user.model';

export enum FriendshipStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected',
}

@Table({ tableName: 'friendships', timestamps: false })
export class Friendship extends Model {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;

  @ForeignKey(() => User)
  @Column({ type: DataType.INTEGER, allowNull: false })
  declare sender_id: number;

  @ForeignKey(() => User)
  @Column({ type: DataType.INTEGER, allowNull: false })
  declare receiver_id: number;

  @Column({
    type: DataType.ENUM(...Object.values(FriendshipStatus)),
    allowNull: false,
    defaultValue: FriendshipStatus.PENDING,
    validate: { isIn: [Object.values(FriendshipStatus)] },
  })
  declare status: FriendshipStatus;

  @BelongsTo(() => User, {
    foreignKey: 'sender_id',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  declare sender: User;

  @BelongsTo(() => User, {
    foreignKey: 'receiver_id',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  declare receiver: User;
}

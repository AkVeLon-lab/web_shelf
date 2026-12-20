import { Column, DataType, HasMany, Model, Table } from 'sequelize-typescript';
import { Item } from '../items/item.model';

@Table({ tableName: 'categories', timestamps: false })
export class Category extends Model {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;

  @Column({
    type: DataType.STRING(100),
    allowNull: false,
    unique: true,
  })
  declare name: string;

  @HasMany(() => Item, {
    foreignKey: 'category_id',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  declare items: Item[];
}

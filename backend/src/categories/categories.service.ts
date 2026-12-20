import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Category } from './category.model';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category)
    private readonly categoryModel: typeof Category,
  ) {}

  findAll(): Promise<Category[]> {
    return this.categoryModel.findAll({
      order: [['name', 'ASC']],
    });
  }
}
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ItemType } from './item.model';

export class CreateItemDto {
  @ApiProperty({ example: 'Хоббит', maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @ApiProperty({ description: 'ID жанра из справочника', example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  category_id: number;

  @ApiProperty({ enum: ItemType, example: ItemType.BOOK })
  @IsEnum(ItemType)
  item_type: ItemType;

  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  total_quantity: number;

  @ApiPropertyOptional({
    description: 'Год, целое число в диапазоне PostgreSQL SMALLINT',
    example: 1937,
    minimum: -32768,
    maximum: 32767,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(-32768)
  @Max(32767)
  year?: number;
}
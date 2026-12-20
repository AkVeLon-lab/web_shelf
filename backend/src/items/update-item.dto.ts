import { ApiPropertyOptional } from '@nestjs/swagger';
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
  ValidateIf,
} from 'class-validator';
import { ItemType } from './item.model';

export class UpdateItemDto {
  @ApiPropertyOptional({ example: 'Хоббит', maxLength: 200 })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ description: 'ID жанра', example: 1, minimum: 1 })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  category_id?: number;

  @ApiPropertyOptional({ enum: ItemType })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsEnum(ItemType)
  item_type?: ItemType;

  @ApiPropertyOptional({
    description:
      'Количество экземпляров. Уменьшение допустимо только при достаточности для всех текущих и будущих обязательств',
    type: 'integer',
    example: 2,
    minimum: 1,
    maximum: 2147483647,
  })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  total_quantity?: number;

  @ApiPropertyOptional({
    description: 'Год; null очищает значение',
    type: 'integer',
    nullable: true,
    example: 1937,
    minimum: -32768,
    maximum: 32767,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(-32768)
  @Max(32767)
  year?: number | null;
}

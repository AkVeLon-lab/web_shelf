import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { LoanStatus } from './loan.model';

export enum LoanRole {
  BORROWER = 'borrower',
  OWNER = 'owner',
}

export class LoansQueryDto {
  @ApiPropertyOptional({
    description:
      'borrower — беру у друзей; owner — одалживаю свои вещи. Без фильтра — обе роли',
    enum: LoanRole,
  })
  @IsOptional()
  @IsEnum(LoanRole)
  role?: LoanRole;

  @ApiPropertyOptional({
    description: 'Статус договорённости; без фильтра — все статусы',
    enum: LoanStatus,
  })
  @IsOptional()
  @IsEnum(LoanStatus)
  status?: LoanStatus;

  @ApiPropertyOptional({
    description: 'Номер страницы',
    type: 'integer',
    minimum: 1,
    maximum: 2147483647,
    default: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  page: number = 1;

  @ApiPropertyOptional({
    description: 'Количество договорённостей на странице',
    type: 'integer',
    minimum: 1,
    maximum: 50,
    default: 10,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 10;
}

import { ApiProperty } from '@nestjs/swagger';
import { ItemType } from '../items/item.model';
import { LoanStatus } from './loan.model';

class LoanParticipantDto {
  @ApiProperty({ type: 'integer', example: 2 })
  id: number;

  @ApiProperty({ example: 'Тестовый пользователь' })
  full_name: string;
}

class LoanItemDto {
  @ApiProperty({ type: 'integer', example: 1 })
  id: number;

  @ApiProperty({ type: 'integer', example: 1 })
  owner_id: number;

  @ApiProperty({ example: 'Хоббит' })
  title: string;

  @ApiProperty({ enum: ItemType })
  item_type: ItemType;

  @ApiProperty({
    description: 'Дата снятия с полки; договорённость остаётся доступной',
    type: Date,
    nullable: true,
  })
  archived_at: Date | null;

  @ApiProperty({ type: LoanParticipantDto })
  owner: LoanParticipantDto;
}

export class LoanResponseDto {
  @ApiProperty({ type: 'integer', example: 1 })
  id: number;

  @ApiProperty({ type: 'integer', example: 2 })
  borrower_id: number;

  @ApiProperty({ type: 'integer', example: 1 })
  item_id: number;

  @ApiProperty({
    description: 'Первый день по Иркутску',
    type: 'string',
    format: 'date',
    example: '2026-12-25',
  })
  issued_at: string;

  @ApiProperty({
    description: 'Последний включённый день по Иркутску',
    type: 'string',
    format: 'date',
    example: '2026-12-30',
  })
  due_at: string;

  @ApiProperty({ type: 'string', format: 'date', nullable: true })
  returned_at: string | null;

  @ApiProperty({ enum: LoanStatus })
  status: LoanStatus;

  @ApiProperty({ type: Date, nullable: true })
  confirmed_at: Date | null;

  @ApiProperty({
    description: 'Точный срок текущего ответа, ISO 8601 с часовым поясом',
    type: Date,
    nullable: true,
  })
  response_deadline_at: Date | null;

  @ApiProperty({
    description: 'Период начался, бронь ожидает возврата экземпляра',
  })
  is_waiting_for_return: boolean;

  @ApiProperty({
    description: 'Активная выдача просрочена и возврат не отмечен',
  })
  is_overdue: boolean;

  @ApiProperty({ description: 'Сегодня ожидается возврат активной выдачи' })
  return_due_today: boolean;

  @ApiProperty({ type: LoanParticipantDto })
  borrower: LoanParticipantDto;

  @ApiProperty({ type: LoanItemDto })
  item: LoanItemDto;
}

export class LoansPageDto {
  @ApiProperty({ type: [LoanResponseDto] })
  items: LoanResponseDto[];

  @ApiProperty({ type: 'integer', example: 1 })
  total: number;

  @ApiProperty({ type: 'integer', example: 1 })
  page: number;

  @ApiProperty({ type: 'integer', example: 10 })
  limit: number;

  @ApiProperty({ type: 'integer', example: 1 })
  pages: number;
}

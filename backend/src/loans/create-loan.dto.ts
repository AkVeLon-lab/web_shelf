import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsInt, Matches, Max, Min } from 'class-validator';

export class CreateLoanDto {
  @ApiProperty({
    description: 'ID вещи с полки принятого друга; запрос на один экземпляр',
    type: 'integer',
    minimum: 1,
    maximum: 2147483647,
    example: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  item_id: number;

  @ApiProperty({
    description:
      'Первый день брони по Иркутску (Asia/Irkutsk), не раньше завтрашнего дня',
    type: 'string',
    format: 'date',
    example: '2026-12-25',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Дата начала должна быть в формате YYYY-MM-DD без времени',
  })
  @IsDateString(
    { strict: true },
    { message: 'Дата начала должна быть существующей календарной датой' },
  )
  issued_at: string;

  @ApiProperty({
    description:
      'Последний включённый день брони по Иркутску, не раньше первого дня',
    type: 'string',
    format: 'date',
    example: '2026-12-30',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Дата возврата должна быть в формате YYYY-MM-DD без времени',
  })
  @IsDateString(
    { strict: true },
    { message: 'Дата возврата должна быть существующей календарной датой' },
  )
  due_at: string;
}

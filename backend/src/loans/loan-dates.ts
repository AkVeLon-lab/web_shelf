import { BadRequestException } from '@nestjs/common';

export const LOAN_TIME_ZONE = 'Asia/Irkutsk';

const DAY_MS = 24 * 60 * 60 * 1000;
const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: LOAN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function isLoanCalendarDate(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000-')
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function loanDateAt(now: Date): string {
  const { year, month, day } = Object.fromEntries(
    dateFormatter.formatToParts(now).map((part) => [part.type, part.value]),
  );
  return `${year}-${month}-${day}`;
}

export function loanDayStart(date: string): Date {
  if (!isLoanCalendarDate(date)) {
    throw new BadRequestException(
      'Нужна существующая календарная дата в формате YYYY-MM-DD',
    );
  }

  // Для календаря приложения используем Иркутск: UTC+8, без сезонного перевода.
  // Явное смещение исключает зависимость от часового пояса ОС сервера.
  return new Date(`${date}T00:00:00.000+08:00`);
}

export function loanDayEndExclusive(date: string): Date {
  // Вместо 23:59:59.999 берём невключённое начало следующего дня:
  // при now >= этой границы включённый последний день уже закончился.
  return new Date(loanDayStart(date).getTime() + DAY_MS);
}

export function validateNewLoanPeriod(
  issuedAt: string,
  dueAt: string,
  now: Date,
): void {
  if (!isLoanCalendarDate(issuedAt) || !isLoanCalendarDate(dueAt)) {
    throw new BadRequestException(
      'Даты начала и возврата должны быть существующими датами в формате YYYY-MM-DD',
    );
  }

  if (issuedAt <= loanDateAt(now)) {
    throw new BadRequestException(
      'Запросить бронь можно только с завтрашнего дня по Иркутску',
    );
  }

  if (dueAt < issuedAt) {
    throw new BadRequestException(
      'Дата возврата не может быть раньше даты начала',
    );
  }
}

export function ownerResponseDeadline(issuedAt: string, createdAt: Date): Date {
  return new Date(
    Math.min(createdAt.getTime() + DAY_MS, loanDayStart(issuedAt).getTime()),
  );
}

export function borrowerResponseDeadline(dueAt: string, offeredAt: Date): Date {
  return new Date(
    Math.min(
      offeredAt.getTime() + DAY_MS,
      loanDayEndExclusive(dueAt).getTime(),
    ),
  );
}

import { loanDateAt, loanDayEndExclusive, loanDayStart } from './loan-dates';
import { Loan, LoanStatus } from './loan.model';

export type LoanOccupancy = Pick<
  Loan,
  'issued_at' | 'due_at' | 'returned_at' | 'status'
>;

export function maxLoanOccupancy(
  loans: readonly LoanOccupancy[],
  issuedAt: string,
  dueAt: string,
  now: Date,
): number {
  return maxOccupancyInRange(
    loans,
    loanDayStart(issuedAt).getTime(),
    loanDayEndExclusive(dueAt).getTime(),
    loanDateAt(now),
  );
}

export function maxRemainingLoanOccupancy(
  loans: readonly LoanOccupancy[],
  now: Date,
): number {
  const today = loanDateAt(now);
  // Для уменьшения количества проверяем сегодня и всё будущее, а не
  // выбранное число дней. Прошедшие пики уже не ограничивают количество.
  return maxOccupancyInRange(
    loans,
    loanDayStart(today).getTime(),
    Number.POSITIVE_INFINITY,
    today,
  );
}

function maxOccupancyInRange(
  loans: readonly LoanOccupancy[],
  periodStart: number,
  periodEnd: number,
  today: string,
): number {
  const events = new Map<number, number>();

  for (const loan of loans) {
    if (
      loan.returned_at !== null ||
      ![
        LoanStatus.CONFIRMED,
        LoanStatus.AWAITING_RESPONSE,
        LoanStatus.ACTIVE,
      ].includes(loan.status)
    ) {
      continue;
    }

    const start = Math.max(periodStart, loanDayStart(loan.issued_at).getTime());
    // У просроченной выдачи нет известного конца: до отметки возврата
    // она занимает экземпляр на всём оставшемся проверяемом периоде.
    const overdue = loan.status === LoanStatus.ACTIVE && loan.due_at < today;
    const end = overdue
      ? periodEnd
      : Math.min(periodEnd, loanDayEndExclusive(loan.due_at).getTime());

    if (start >= end) {
      continue;
    }

    events.set(start, (events.get(start) ?? 0) + 1);
    if (Number.isFinite(end)) {
      events.set(end, (events.get(end) ?? 0) - 1);
    }
  }

  let occupied = 0;
  let maximum = 0;

  // События одной границы уже объединены: освобождение после включённого
  // последнего дня и начало новой брони не создают ложного пересечения.
  for (const [, delta] of [...events].sort(
    ([first], [second]) => first - second,
  )) {
    occupied += delta;
    maximum = Math.max(maximum, occupied);
  }

  return maximum;
}

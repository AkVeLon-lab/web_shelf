import {
  borrowerResponseDeadline,
  loanDateAt,
  loanDayEndExclusive,
  loanDayStart,
} from './loan-dates';
import { Loan, LoanStatus } from './loan.model';

export type LifecycleLoan = Pick<
  Loan,
  | 'id'
  | 'issued_at'
  | 'due_at'
  | 'returned_at'
  | 'status'
  | 'confirmed_at'
  | 'response_deadline_at'
>;

export interface LoanTransition {
  id: number;
  status: LoanStatus;
  response_deadline_at: Date | null;
}

export interface LifecyclePlan {
  changes: LoanTransition[];
  waitingIds: Set<number>;
}

function priority(first: LifecycleLoan, second: LifecycleLoan): number {
  const firstTime = first.confirmed_at?.getTime() ?? Number.POSITIVE_INFINITY;
  const secondTime = second.confirmed_at?.getTime() ?? Number.POSITIVE_INFINITY;
  return firstTime === secondTime
    ? first.id - second.id
    : firstTime - secondTime;
}

/**
 * Чистый расчёт переходов. Перед освобождением экземпляра вызывающий код
 * получает waitingIds, после изменения — передаёт их повторному расчёту
 * в ТОЙ ЖЕ транзакции. Между ожиданием и предложением нет отдельного коммита.
 */
export function planLoanLifecycle(
  records: readonly LifecycleLoan[],
  totalQuantity: number,
  now: Date,
  previouslyWaiting: ReadonlySet<number> = new Set<number>(),
): LifecyclePlan {
  const today = loanDateAt(now);
  const timestamp = now.getTime();
  const loans = records
    .filter((loan) => loan.returned_at === null)
    .map((loan) => ({
      id: loan.id,
      issued_at: loan.issued_at,
      due_at: loan.due_at,
      returned_at: loan.returned_at,
      status: loan.status,
      confirmed_at: loan.confirmed_at,
      response_deadline_at: loan.response_deadline_at,
    }));
  const changes = new Map<number, LoanTransition>();
  const waiting = new Map<number, LifecycleLoan>();

  const transition = (
    loan: LifecycleLoan,
    status: LoanStatus,
    deadline: Date | null = null,
  ) => {
    loan.status = status;
    loan.response_deadline_at = deadline;
    changes.set(loan.id, {
      id: loan.id,
      status,
      response_deadline_at: deadline,
    });
    waiting.delete(loan.id);
  };

  // Активные выдачи занимают экземпляр независимо от due_at.
  let occupied = loans.filter(
    (loan) =>
      loan.status === LoanStatus.ACTIVE ||
      loan.status === LoanStatus.AWAITING_RESPONSE,
  ).length;

  type Event = {
    at: number;
    kind: 'start' | 'expire_offer';
    loan: LifecycleLoan;
  };
  const events: Event[] = [];

  for (const loan of loans) {
    if (loan.status === LoanStatus.PENDING) {
      const deadline = Math.min(
        loan.response_deadline_at?.getTime() ?? timestamp,
        loanDayStart(loan.issued_at).getTime(),
      );
      if (!Number.isFinite(deadline) || timestamp >= deadline) {
        transition(loan, LoanStatus.CANCELLED);
      }
    } else if (loan.status === LoanStatus.AWAITING_RESPONSE) {
      const deadline = Math.min(
        loan.response_deadline_at?.getTime() ?? timestamp,
        loanDayEndExclusive(loan.due_at).getTime(),
      );
      if (!Number.isFinite(deadline) || timestamp >= deadline) {
        events.push({
          at: Number.isFinite(deadline) ? deadline : timestamp,
          kind: 'expire_offer',
          loan,
        });
      }
    } else if (loan.status === LoanStatus.CONFIRMED) {
      if (loan.due_at < today) {
        // Не выданная в пределах своего периода бронь заканчивается.
        // Из confirmed нельзя задним числом создавать фактическую выдачу.
        transition(loan, LoanStatus.CANCELLED);
      } else if (loan.issued_at <= today) {
        if (previouslyWaiting.has(loan.id)) {
          waiting.set(loan.id, loan);
        } else {
          events.push({
            at: loanDayStart(loan.issued_at).getTime(),
            kind: 'start',
            loan,
          });
        }
      }
    }
  }

  const allocate = (starters: LifecycleLoan[] = []) => {
    const freshIds = new Set(starters.map((loan) => loan.id));
    for (const loan of [...waiting.values(), ...starters].sort(priority)) {
      if (occupied < totalQuantity) {
        if (freshIds.has(loan.id)) {
          transition(loan, LoanStatus.ACTIVE);
        } else {
          transition(
            loan,
            LoanStatus.AWAITING_RESPONSE,
            borrowerResponseDeadline(loan.due_at, now),
          );
        }
        occupied += 1;
      } else {
        waiting.set(loan.id, loan);
      }
    }
  };

  // После возврата/увеличения количества сначала обслуживаем уже ждавших,
  // по confirmed_at, а не по ID или началу периода.
  allocate();

  events.sort((first, second) => {
    if (first.at !== second.at) return first.at - second.at;
    if (first.kind !== second.kind) {
      return first.kind === 'expire_offer' ? -1 : 1;
    }
    return priority(first.loan, second.loan);
  });

  for (let index = 0; index < events.length;) {
    const at = events[index].at;
    const starters: LifecycleLoan[] = [];
    while (index < events.length && events[index].at === at) {
      const event = events[index++];
      if (event.kind === 'expire_offer') {
        transition(event.loan, LoanStatus.CANCELLED);
        occupied -= 1;
      } else {
        starters.push(event.loan);
      }
    }
    // На одной границе учитываем ВСЕХ уже подходящих кандидатов:
    // истечение предложения не должно обойти приоритет новой брони,
    // которая начинается в этот же момент.
    allocate(starters);
  }

  return {
    changes: [...changes.values()],
    waitingIds: new Set(waiting.keys()),
  };
}

import type { LocationQuery } from 'vue-router'
import type { LoanAction, LoanEntry, LoanFilters, LoanRole, LoanStatus } from '@/types/loans'

export const loanStatusLabels: Record<LoanStatus, string> = {
  pending: 'Ожидает решения владельца',
  confirmed: 'Бронь подтверждена',
  awaiting_response: 'Предложен оставшийся срок',
  active: 'Вещь в пользовании',
  returned: 'Вещь возвращена',
  rejected: 'Запрос отклонён',
  cancelled: 'Запрос отменён',
}

export const loanActionLabels: Record<LoanAction, string> = {
  confirm: 'Подтвердить',
  reject: 'Отклонить',
  cancel: 'Отменить запрос',
  return: 'Вещь вернули',
  'accept-remaining': 'Взять на оставшийся срок',
}

export const loanActionSuccess: Record<LoanAction, string> = {
  confirm: 'Бронь подтверждена. Один экземпляр зарезервирован на указанный период.',
  reject: 'Запрос отклонён.',
  cancel: 'Договорённость отменена.',
  return: 'Возврат подтверждён. Вещь вернули.',
  'accept-remaining': 'Пользование началось. Исходная дата окончания сохранена.',
}

export const LOANS_PAGE_SIZE = 10

export function readLoanQuery(query: LocationQuery): LoanFilters {
  const status = typeof query.status === 'string' ? query.status : 'pending'
  const page = typeof query.page === 'string' && /^\d+$/.test(query.page) ? Number(query.page) : 1
  return {
    role: query.role === 'borrower' ? 'borrower' : 'owner',
    status:
      status === '' || Object.hasOwn(loanStatusLabels, status)
        ? (status as LoanStatus | '')
        : 'pending',
    page: Number.isInteger(page) && page > 0 && page <= 2_147_483_647 ? page : 1,
  }
}

export function readBookingsQuery(query: LocationQuery): LoanFilters {
  const filters = readLoanQuery(query)
  return {
    ...filters,
    role: query.role === 'owner' ? 'owner' : 'borrower',
    status:
      filters.status && filters.status !== 'pending' && typeof query.status === 'string'
        ? filters.status
        : 'active',
  }
}

export function loanBookingActions(
  loan: LoanEntry,
  viewerId: number,
  role: LoanRole,
  now: number,
): LoanAction[] {
  if (
    role === 'owner' &&
    loan.item.owner_id === viewerId &&
    loan.status === 'active' &&
    loan.returned_at === null
  ) {
    return ['return']
  }
  if (role === 'borrower' && loan.borrower_id === viewerId && loan.returned_at === null) {
    if (remainingOfferIsLive(loan, now)) return ['accept-remaining', 'cancel']
    if (
      loan.status === 'confirmed' &&
      loan.is_waiting_for_return &&
      now >= Date.parse(`${loan.issued_at}T00:00:00+08:00`) &&
      now < loanPeriodEnd(loan.due_at)
    )
      return ['cancel']
  }
  return loan.status === 'confirmed' ? loanRequestActions(loan, viewerId, role, now) : []
}

// Иркутск использует UTC+8; последний календарный день включён целиком.
export function loanPeriodEnd(dueAt: string): number {
  return Date.parse(`${dueAt}T00:00:00+08:00`) + 86_400_000
}

export function remainingOfferIsLive(loan: LoanEntry, now: number): boolean {
  return (
    loan.status === 'awaiting_response' &&
    loan.returned_at === null &&
    !!loan.response_deadline_at &&
    now >= Date.parse(`${loan.issued_at}T00:00:00+08:00`) &&
    now < loanPeriodEnd(loan.due_at) &&
    now < Date.parse(loan.response_deadline_at)
  )
}

export function loanLifecycleNeedsRefresh(loan: LoanEntry, now: number): boolean {
  const end = loanPeriodEnd(loan.due_at)
  if (loan.status === 'awaiting_response') {
    return !loan.response_deadline_at || now >= Date.parse(loan.response_deadline_at) || now >= end
  }
  if (loan.status === 'confirmed') {
    return loan.is_waiting_for_return
      ? now >= end
      : now >= Date.parse(`${loan.issued_at}T00:00:00+08:00`)
  }
  if (loan.status === 'active' && !loan.is_overdue) {
    return (
      now >= end || (!loan.return_due_today && now >= Date.parse(`${loan.due_at}T00:00:00+08:00`))
    )
  }
  return false
}

export function loanActionLabel(action: LoanAction, loan: LoanEntry): string {
  if (action !== 'cancel') return loanActionLabels[action]
  if (loan.status === 'awaiting_response') return 'Отказаться'
  if (loan.status === 'confirmed')
    return loan.is_waiting_for_return ? 'Отменить ожидание' : 'Отменить бронь'
  return loanActionLabels.cancel
}

export function loanRequestActions(
  loan: LoanEntry,
  viewerId: number,
  role: LoanRole,
  now: number,
): LoanAction[] {
  const start = Date.parse(`${loan.issued_at}T00:00:00+08:00`)
  if (!Number.isFinite(start) || now >= start) return []
  if (
    loan.status === 'pending' &&
    (loan.item.archived_at ||
      !loan.response_deadline_at ||
      now >= Date.parse(loan.response_deadline_at))
  )
    return []
  if (role === 'owner' && loan.item.owner_id === viewerId && loan.status === 'pending') {
    return ['confirm', 'reject']
  }
  if (
    role === 'borrower' &&
    loan.borrower_id === viewerId &&
    (loan.status === 'pending' || loan.status === 'confirmed')
  ) {
    return ['cancel']
  }
  return []
}

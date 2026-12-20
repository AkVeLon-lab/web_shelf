import { ApiError, apiRequest } from './http'
import { validLoanDate } from '@/lib/loan-dates'
import { LOANS_PAGE_SIZE } from '@/lib/loans'
import type {
  LoanAction,
  LoanEntry,
  LoanFilters,
  LoanParticipant,
  LoanRequestPayload,
  LoanRequestResult,
  LoanRole,
  LoansPage,
  LoanStatus,
} from '@/types/loans'

const statuses: LoanStatus[] = [
  'pending',
  'confirmed',
  'awaiting_response',
  'active',
  'returned',
  'rejected',
  'cancelled',
]

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object'
}

function id(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0 && (value as number) <= 2_147_483_647
}

function unexpected(): never {
  throw new ApiError('Сервер вернул неожиданные данные бронирования.', 502)
}

function loanResult(value: unknown, borrowerId: number): LoanRequestResult {
  if (
    !record(value) ||
    !id(value.id) ||
    value.borrower_id !== borrowerId ||
    !id(value.item_id) ||
    !validLoanDate(value.issued_at) ||
    !validLoanDate(value.due_at) ||
    value.due_at < value.issued_at ||
    !statuses.includes(value.status as LoanStatus) ||
    (value.response_deadline_at !== null &&
      (typeof value.response_deadline_at !== 'string' ||
        !Number.isFinite(Date.parse(value.response_deadline_at))))
  ) {
    unexpected()
  }
  return {
    id: value.id,
    item_id: value.item_id,
    borrower_id: borrowerId,
    issued_at: value.issued_at,
    due_at: value.due_at,
    status: value.status as LoanStatus,
    response_deadline_at: value.response_deadline_at as string | null,
  }
}

function participant(value: unknown): value is LoanParticipant {
  return record(value) && id(value.id) && typeof value.full_name === 'string'
}

function loanEntry(value: unknown, viewerId: number, role?: LoanRole): LoanEntry {
  if (
    !record(value) ||
    !id(value.borrower_id) ||
    (value.returned_at !== null && !validLoanDate(value.returned_at)) ||
    (value.status === 'returned' ? value.returned_at === null : value.returned_at !== null) ||
    typeof value.is_waiting_for_return !== 'boolean' ||
    typeof value.is_overdue !== 'boolean' ||
    typeof value.return_due_today !== 'boolean' ||
    (value.is_waiting_for_return && value.status !== 'confirmed') ||
    ((value.is_overdue || value.return_due_today) && value.status !== 'active') ||
    (value.is_overdue && value.return_due_today) ||
    !participant(value.borrower) ||
    value.borrower.id !== value.borrower_id ||
    !record(value.item) ||
    !id(value.item.owner_id) ||
    value.item.id !== value.item_id ||
    typeof value.item.title !== 'string' ||
    (value.item.item_type !== 'book' && value.item.item_type !== 'movie') ||
    !participant(value.item.owner) ||
    value.item.owner.id !== value.item.owner_id ||
    (value.item.archived_at !== null &&
      (typeof value.item.archived_at !== 'string' ||
        !Number.isFinite(Date.parse(value.item.archived_at)))) ||
    (role === 'owner'
      ? value.item.owner_id !== viewerId
      : role === 'borrower'
        ? value.borrower_id !== viewerId
        : value.item.owner_id !== viewerId && value.borrower_id !== viewerId)
  ) {
    unexpected()
  }
  const result = loanResult(value, value.borrower_id)
  return {
    ...result,
    returned_at: value.returned_at as string | null,
    is_waiting_for_return: value.is_waiting_for_return,
    is_overdue: value.is_overdue,
    return_due_today: value.return_due_today,
    borrower: { id: value.borrower.id, full_name: value.borrower.full_name },
    item: {
      id: result.item_id,
      owner_id: value.item.owner_id,
      title: value.item.title,
      item_type: value.item.item_type,
      archived_at: value.item.archived_at as string | null,
      owner: { id: value.item.owner.id, full_name: value.item.owner.full_name },
    },
  }
}

export async function getLoanRequests(
  filters: LoanFilters,
  viewerId: number,
  token: string,
  signal?: AbortSignal,
): Promise<LoansPage> {
  const query = new URLSearchParams({
    role: filters.role,
    page: String(filters.page),
    limit: String(LOANS_PAGE_SIZE),
  })
  if (filters.status) query.set('status', filters.status)
  const data = await apiRequest<unknown>(`/loans?${query}`, { token, signal })
  if (
    !record(data) ||
    !Array.isArray(data.items) ||
    data.page !== filters.page ||
    data.limit !== LOANS_PAGE_SIZE ||
    !Number.isSafeInteger(data.total) ||
    (data.total as number) < 0 ||
    !Number.isSafeInteger(data.pages) ||
    (data.pages as number) < 0 ||
    data.pages !== Math.ceil((data.total as number) / LOANS_PAGE_SIZE)
  ) {
    unexpected()
  }
  const items = data.items.map((entry) => loanEntry(entry, viewerId, filters.role))
  if (filters.status && items.some((entry) => entry.status !== filters.status)) unexpected()
  return {
    items,
    total: data.total as number,
    page: filters.page,
    limit: LOANS_PAGE_SIZE,
    pages: data.pages as number,
  }
}

export async function getLoanRequest(
  loanId: number,
  viewerId: number,
  token: string,
  signal?: AbortSignal,
): Promise<LoanEntry> {
  const result = loanEntry(
    await apiRequest<unknown>(`/loans/${loanId}`, { token, signal }),
    viewerId,
  )
  if (result.id !== loanId) unexpected()
  return result
}

export async function changeLoanRequest(
  loanId: number,
  action: LoanAction,
  viewerId: number,
  token: string,
): Promise<LoanEntry> {
  const result = loanEntry(
    await apiRequest<unknown>(`/loans/${loanId}/${action}`, { method: 'PATCH', token }),
    viewerId,
    action === 'cancel' || action === 'accept-remaining' ? 'borrower' : 'owner',
  )
  const expected: Record<LoanAction, LoanStatus> = {
    confirm: 'confirmed',
    reject: 'rejected',
    cancel: 'cancelled',
    return: 'returned',
    'accept-remaining': 'active',
  }
  if (result.id !== loanId || result.status !== expected[action]) unexpected()
  return result
}

export async function createLoanRequest(
  payload: LoanRequestPayload,
  borrowerId: number,
  token: string,
): Promise<LoanRequestResult> {
  const result = loanResult(
    await apiRequest<unknown>('/loans', { method: 'POST', body: payload, token }),
    borrowerId,
  )
  if (
    result.item_id !== payload.item_id ||
    result.issued_at !== payload.issued_at ||
    result.due_at !== payload.due_at ||
    result.status !== 'pending' ||
    !result.response_deadline_at
  ) {
    unexpected()
  }
  return result
}

// Только ручная сверка после неоднозначного результата POST, не экран списка запросов.
export async function findMatchingLoanRequest(
  payload: LoanRequestPayload,
  borrowerId: number,
  token: string,
  signal: AbortSignal,
): Promise<LoanRequestResult | null> {
  let page = 1
  let lastPage = 1
  do {
    const data = await apiRequest<unknown>(`/loans?role=borrower&page=${page}&limit=50`, {
      token,
      signal,
    })
    if (
      !record(data) ||
      !Array.isArray(data.items) ||
      data.page !== page ||
      !Number.isSafeInteger(data.total) ||
      (data.total as number) < 0 ||
      !id(data.limit) ||
      !Number.isSafeInteger(data.pages) ||
      (data.pages as number) < 0 ||
      data.pages !== Math.ceil((data.total as number) / data.limit)
    ) {
      unexpected()
    }
    // Не расширяем обход бесконечно, если параллельно появляются новые записи.
    if (page === 1) lastPage = data.pages as number
    for (const entry of data.items) {
      const result = loanResult(entry, borrowerId)
      if (
        result.item_id === payload.item_id &&
        result.issued_at === payload.issued_at &&
        result.due_at === payload.due_at
      ) {
        return result
      }
    }
    page++
  } while (page <= lastPage)
  return null
}

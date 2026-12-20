export type LoanStatus =
  'pending' | 'confirmed' | 'awaiting_response' | 'active' | 'returned' | 'rejected' | 'cancelled'

export interface LoanRequestPayload {
  item_id: number
  issued_at: string
  due_at: string
}

export interface LoanRequestResult extends LoanRequestPayload {
  id: number
  borrower_id: number
  status: LoanStatus
  response_deadline_at: string | null
}

export type LoanRole = 'owner' | 'borrower'
export type LoanAction = 'confirm' | 'reject' | 'cancel' | 'return' | 'accept-remaining'

export interface LoanParticipant {
  id: number
  full_name: string
}

export interface LoanEntry extends LoanRequestResult {
  returned_at: string | null
  is_waiting_for_return: boolean
  is_overdue: boolean
  return_due_today: boolean
  borrower: LoanParticipant
  item: {
    id: number
    owner_id: number
    title: string
    item_type: 'book' | 'movie'
    archived_at: string | null
    owner: LoanParticipant
  }
}

export interface LoanFilters {
  role: LoanRole
  status: LoanStatus | ''
  page: number
}

export interface LoansPage {
  items: LoanEntry[]
  total: number
  page: number
  limit: number
  pages: number
}

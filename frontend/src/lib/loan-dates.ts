const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Irkutsk',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function validLoanDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000'))
    return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function tomorrowInIrkutsk(now = new Date()): string {
  const parts = calendar.formatToParts(now)
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((value) => value.type === type)?.value
  const date = new Date(`${part('year')}-${part('month')}-${part('day')}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

export function validateLoanPeriod(issuedAt: string, dueAt: string, minimum: string) {
  const errors: { issued_at?: string; due_at?: string } = {}
  if (!validLoanDate(issuedAt)) errors.issued_at = 'Выберите существующую дату начала.'
  else if (issuedAt < minimum) errors.issued_at = 'Начало — не раньше завтрашнего дня по Иркутску.'
  if (!validLoanDate(dueAt)) errors.due_at = 'Выберите существующий последний день.'
  else if (validLoanDate(issuedAt) && dueAt < issuedAt)
    errors.due_at = 'Последний день не может быть раньше первого.'
  return errors
}

export function formatLoanDate(value: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Irkutsk',
    dateStyle: 'long',
  }).format(new Date(`${value}T00:00:00+08:00`))
}

export function formatLoanDeadline(value: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Irkutsk',
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(value))
}

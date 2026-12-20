import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type { ShelfFilters } from '@/types/items'

export const SHELF_PAGE_SIZE = 12

function positiveInteger(value: unknown, maximum: number): number | undefined {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    return undefined
  }

  const number = Number(value)
  return Number.isSafeInteger(number) && number <= maximum ? number : undefined
}

export function readShelfQuery(query: LocationQuery): ShelfFilters {
  return {
    item_type: query.item_type === 'movie' ? 'movie' : 'book',
    search: typeof query.search === 'string' ? query.search.trim().slice(0, 200) : '',
    category_id: positiveInteger(query.category_id, 2_147_483_647),
    page: positiveInteger(query.page, Math.floor(Number.MAX_SAFE_INTEGER / SHELF_PAGE_SIZE)) ?? 1,
  }
}

export function writeShelfQuery(filters: ShelfFilters): LocationQueryRaw {
  return {
    item_type: filters.item_type === 'movie' ? 'movie' : undefined,
    search: filters.search || undefined,
    category_id: filters.category_id?.toString(),
    page: filters.page > 1 ? filters.page.toString() : undefined,
  }
}

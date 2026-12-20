import { ApiError, apiBlob, apiRequest } from './http'
import { SHELF_PAGE_SIZE } from '@/lib/shelf-query'
import type {
  Category,
  ItemDetails,
  ItemPayload,
  ItemsPage,
  ShelfFilters,
  ShelfItem,
} from '@/types/items'

function integer(value: unknown, minimum: number): value is number {
  return Number.isSafeInteger(value) && (value as number) >= minimum
}

function validItem(item: ShelfItem): boolean {
  return (
    item !== null &&
    typeof item === 'object' &&
    integer(item.id, 1) &&
    integer(item.category_id, 1) &&
    typeof item.title === 'string' &&
    (item.item_type === 'book' || item.item_type === 'movie') &&
    integer(item.total_quantity, 1) &&
    (item.year === null || Number.isInteger(item.year))
  )
}

function itemDetails(data: ItemDetails): ItemDetails {
  if (!validItem(data) || !integer(data.owner_id, 1)) {
    throw new ApiError('Сервер вернул неожиданные данные вещи.', 502)
  }
  const { id, owner_id, title, category_id, item_type, year, total_quantity } = data
  return { id, owner_id, title, category_id, item_type, year, total_quantity }
}

export async function getItem(
  itemId: number,
  token: string,
  signal?: AbortSignal,
): Promise<ItemDetails> {
  return itemDetails(await apiRequest<ItemDetails>(`/items/${itemId}`, { token, signal }))
}

export async function createItem(
  payload: ItemPayload,
  cover: File,
  token: string,
): Promise<ItemDetails> {
  const body = new FormData()
  body.append('title', payload.title)
  body.append('category_id', payload.category_id.toString())
  body.append('item_type', payload.item_type)
  body.append('total_quantity', payload.total_quantity.toString())
  if (payload.year !== null) body.append('year', payload.year.toString())
  body.append('cover', cover, cover.name)

  // Content-Type и multipart boundary выставляет браузер.
  return itemDetails(await apiRequest<ItemDetails>('/items', { method: 'POST', body, token }))
}

export async function updateItem(
  itemId: number,
  payload: ItemPayload,
  token: string,
): Promise<ItemDetails> {
  return itemDetails(
    await apiRequest<ItemDetails>(`/items/${itemId}`, {
      method: 'PATCH',
      body: payload,
      token,
    }),
  )
}

export function archiveItem(itemId: number, token: string): Promise<void> {
  return apiRequest<void>(`/items/${itemId}`, { method: 'DELETE', token })
}

export async function getCategories(signal?: AbortSignal): Promise<Category[]> {
  const data = await apiRequest<Category[]>('/categories', { signal })

  if (
    !Array.isArray(data) ||
    !data.every(
      (category) =>
        category !== null &&
        typeof category === 'object' &&
        integer(category.id, 1) &&
        typeof category.name === 'string',
    )
  ) {
    throw new ApiError('Сервер вернул неожиданный список жанров.', 502)
  }

  return data.map(({ id, name }) => ({ id, name }))
}

export async function getOwnItems(
  filters: ShelfFilters,
  token: string,
  signal?: AbortSignal,
): Promise<ItemsPage> {
  return getItemsPage('/items', filters, token, signal)
}

export async function getFriendItems(
  ownerId: number,
  filters: ShelfFilters,
  token: string,
  signal?: AbortSignal,
): Promise<ItemsPage> {
  return getItemsPage(`/items/users/${ownerId}`, filters, token, signal)
}

async function getItemsPage(
  path: string,
  filters: ShelfFilters,
  token: string,
  signal?: AbortSignal,
): Promise<ItemsPage> {
  const query = new URLSearchParams({
    item_type: filters.item_type,
    page: filters.page.toString(),
    limit: SHELF_PAGE_SIZE.toString(),
  })

  if (filters.search) query.set('search', filters.search)
  if (filters.category_id) query.set('category_id', filters.category_id.toString())

  const data = await apiRequest<ItemsPage>(`${path}?${query}`, { token, signal })

  if (
    !data ||
    !Array.isArray(data.items) ||
    !data.items.every(validItem) ||
    !integer(data.total, 0) ||
    !integer(data.page, 1) ||
    !integer(data.limit, 1) ||
    !integer(data.pages, 0) ||
    data.pages !== Math.ceil(data.total / data.limit)
  ) {
    throw new ApiError('Сервер вернул неожиданный список вещей.', 502)
  }

  return {
    ...data,
    items: data.items.map(({ id, title, category_id, item_type, year, total_quantity }) => ({
      id,
      title,
      category_id,
      item_type,
      year,
      total_quantity,
    })),
  }
}

export async function getItemCover(
  itemId: number,
  token: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const blob = await apiBlob(`/items/${itemId}/cover`, { token, signal })

  if (!/^image\/(jpeg|png|webp)$/i.test(blob.type) || blob.size === 0) {
    throw new ApiError('Не удалось прочитать изображение обложки.', 502)
  }

  return blob
}

export type ItemType = 'book' | 'movie'

export interface Category {
  id: number
  name: string
}

export interface ShelfItem {
  id: number
  title: string
  category_id: number
  item_type: ItemType
  year: number | null
  total_quantity: number
}

export interface ItemDetails extends ShelfItem {
  owner_id: number
}

export interface ItemPayload {
  title: string
  category_id: number
  item_type: ItemType
  total_quantity: number
  year: number | null
}

export interface ItemsPage {
  items: ShelfItem[]
  total: number
  page: number
  limit: number
  pages: number
}

export interface ShelfFilters {
  item_type: ItemType
  search: string
  category_id: number | undefined
  page: number
}

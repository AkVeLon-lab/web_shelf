import type { Category, ItemPayload } from '@/types/items'

export interface ItemFormValues {
  title: string
  category_id: string
  item_type: string
  total_quantity: string
  year: string
}

export type ItemField = keyof ItemFormValues | 'cover'
export type ItemErrors = Partial<Record<ItemField, string>>
export const MAX_COVER_SIZE = 2 * 1024 * 1024

export function validateCover(file: File | null): string | undefined {
  if (!file) return 'Выберите обложку.'
  if (file.size === 0) return 'Файл пуст. Выберите другое изображение.'
  if (file.size > MAX_COVER_SIZE) return 'Обложка должна быть не больше 2 МиБ.'
  const supported = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
  if (!supported && !(file.type === '' && /\.(jpe?g|png|webp)$/i.test(file.name))) {
    return 'Выберите изображение JPEG, PNG или WebP.'
  }
}

export function validateItemForm(values: ItemFormValues, categories: Category[]): ItemErrors {
  const errors: ItemErrors = {}
  const title = values.title.trim()
  if (!title) errors.title = 'Введите название.'
  else if (Array.from(title).length > 200)
    errors.title = 'Название должно быть не длиннее 200 символов.'
  if (!categories.some((genre) => genre.id.toString() === values.category_id)) {
    errors.category_id = 'Выберите жанр из списка.'
  }
  if (values.item_type !== 'book' && values.item_type !== 'movie') {
    errors.item_type = 'Выберите книгу или фильм.'
  }
  const quantity = Number(values.total_quantity)
  if (
    !/^\d+$/.test(values.total_quantity) ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 2_147_483_647
  ) {
    errors.total_quantity = 'Укажите целое количество от 1 до 2147483647.'
  }
  const year = values.year.trim()
  if (
    year &&
    (!/^-?\d+$/.test(year) ||
      !Number.isInteger(Number(year)) ||
      Number(year) < -32768 ||
      Number(year) > 32767)
  ) {
    errors.year = 'Укажите целый год от −32768 до 32767 или оставьте поле пустым.'
  }
  return errors
}

export function itemPayload(values: ItemFormValues): ItemPayload {
  return {
    title: values.title.trim(),
    category_id: Number(values.category_id),
    item_type: values.item_type === 'movie' ? 'movie' : 'book',
    total_quantity: Number(values.total_quantity),
    year: values.year.trim() ? Number(values.year) : null,
  }
}

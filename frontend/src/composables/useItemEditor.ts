import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { createItem, getCategories, getItem, updateItem } from '@/api/items'
import { ApiError, getErrorMessage } from '@/api/http'
import { itemPayload, validateCover, validateItemForm } from '@/lib/item-validation'
import type { ItemErrors, ItemField, ItemFormValues } from '@/lib/item-validation'
import { readShelfQuery, writeShelfQuery } from '@/lib/shelf-query'
import { useAuthStore } from '@/stores/auth'
import { useSessionExpiry } from './useSessionExpiry'
import type { Category, ItemDetails } from '@/types/items'

export function useItemEditor() {
  const route = useRoute()
  const router = useRouter()
  const auth = useAuthStore()
  const { expireSession } = useSessionExpiry()
  const isEdit = computed(() => route.name === 'item-edit')
  const original = ref<ItemDetails | null>(null)
  const categories = ref<Category[]>([])
  const loading = ref(true)
  const loadError = ref('')
  const saving = ref(false)
  const serverError = ref('')
  const submitted = ref(false)
  const cover = ref<File | null>(null)
  const previewUrl = ref('')
  const previewError = ref('')
  const fileInput = ref<HTMLInputElement | null>(null)
  const form = reactive<ItemFormValues>({
    title: '',
    category_id: '',
    item_type: readShelfQuery(route.query).item_type,
    total_quantity: '1',
    year: '',
  })
  const baseline = ref('')
  const dirty = computed(
    () =>
      !loading.value &&
      !loadError.value &&
      (JSON.stringify(form) !== baseline.value || cover.value !== null),
  )
  const errors = computed<ItemErrors>(() => {
    const result = submitted.value ? validateItemForm(form, categories.value) : {}
    if (!isEdit.value && (submitted.value || cover.value)) {
      result.cover = previewError.value || validateCover(cover.value)
    }
    return result
  })
  const backLocation = computed(() => ({
    name: 'shelf',
    query: writeShelfQuery(readShelfQuery(route.query)),
  }))
  let controller: AbortController | null = null
  let disposed = false
  let leaveAllowed = false
  let loadId = 0

  function releasePreview() {
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = ''
  }

  function chooseCover(event: Event) {
    cover.value = (event.target as HTMLInputElement).files?.[0] ?? null
    previewError.value = ''
    releasePreview()
    if (cover.value && !validateCover(cover.value)) {
      previewUrl.value = URL.createObjectURL(cover.value)
    }
  }

  function removeCover() {
    cover.value = null
    previewError.value = ''
    releasePreview()
    if (fileInput.value) fileInput.value.value = ''
  }

  function previewFailed() {
    previewError.value = 'Не удалось прочитать изображение. Выберите другую обложку.'
    releasePreview()
  }

  async function load() {
    const requestId = ++loadId
    controller?.abort()
    controller = new AbortController()
    const signal = controller.signal
    const token = auth.token
    loading.value = true
    loadError.value = ''
    try {
      if (!token) return
      const id = Number(route.params.id)
      if (isEdit.value && (!Number.isInteger(id) || id < 1 || id > 2_147_483_647)) {
        throw new ApiError('Вещь не найдена.', 404)
      }
      const [genres, item] = await Promise.all([
        getCategories(signal),
        isEdit.value ? getItem(id, token, signal) : Promise.resolve(null),
      ])
      if (signal.aborted || disposed || requestId !== loadId) return
      if (item && item.owner_id !== auth.user?.id) {
        throw new ApiError('Редактировать можно только вещи со своей полки.', 403)
      }
      categories.value = genres
      original.value = item
      if (item) {
        Object.assign(form, {
          title: item.title,
          category_id: item.category_id.toString(),
          item_type: item.item_type,
          total_quantity: item.total_quantity.toString(),
          year: item.year?.toString() ?? '',
        })
      } else {
        const selected = readShelfQuery(route.query).category_id
        if (genres.some((genre) => genre.id === selected)) form.category_id = String(selected)
      }
      baseline.value = JSON.stringify(form)
    } catch (cause) {
      if (signal.aborted || disposed || requestId !== loadId) return
      if (cause instanceof ApiError && cause.status === 401 && token) {
        leaveAllowed = true
        await expireSession(token)
      } else {
        loadError.value = getErrorMessage(cause)
      }
    } finally {
      if (!disposed && requestId === loadId) loading.value = false
    }
  }

  async function submit() {
    if (saving.value || loading.value || loadError.value || !auth.token) return
    submitted.value = true
    serverError.value = ''
    const firstError = Object.keys(errors.value).find((key) => errors.value[key as ItemField])
    if (firstError) {
      await nextTick()
      document.getElementById(`item-${firstError}`)?.focus()
      return
    }
    const token = auth.token
    saving.value = true
    try {
      const payload = itemPayload(form)
      let saved: ItemDetails
      if (isEdit.value) {
        if (!original.value) throw new ApiError('Вещь не найдена.', 404)
        saved = await updateItem(original.value.id, payload, token)
      } else {
        if (!cover.value) throw new ApiError('Выберите обложку.', 400)
        saved = await createItem(payload, cover.value, token)
      }
      if (disposed || auth.token !== token) return
      leaveAllowed = true
      const query = writeShelfQuery({
        item_type: saved.item_type,
        search: '',
        category_id: undefined,
        page: 1,
      })
      await router.replace({
        name: 'shelf',
        query: { ...query, notice: isEdit.value ? 'updated' : 'created' },
      })
    } catch (cause) {
      if (disposed || auth.token !== token) return
      if (cause instanceof ApiError && cause.status === 401) {
        leaveAllowed = true
        await expireSession(token)
      } else {
        serverError.value =
          cause instanceof ApiError && (cause.status === 0 || cause.status >= 500)
            ? 'Не удалось подтвердить сохранение. Изменения могли сохраниться. Проверьте полку перед повторной отправкой.'
            : getErrorMessage(cause)
      }
    } finally {
      if (!disposed) saving.value = false
    }
  }

  function canLeave() {
    if (leaveAllowed || !auth.isAuthenticated) return true
    if (saving.value) return false
    return !dirty.value || window.confirm('Выйти без сохранения изменений?')
  }

  function beforeUnload(event: BeforeUnloadEvent) {
    if (!leaveAllowed && (dirty.value || saving.value)) {
      event.preventDefault()
      event.returnValue = ''
    }
  }

  async function coverUnauthorized(token: string) {
    leaveAllowed = true
    await expireSession(token)
  }

  onBeforeRouteLeave(canLeave)
  onBeforeRouteUpdate(canLeave)
  onMounted(() => {
    void load()
    window.addEventListener('beforeunload', beforeUnload)
  })
  onBeforeUnmount(() => {
    disposed = true
    loadId++
    controller?.abort()
    releasePreview()
    window.removeEventListener('beforeunload', beforeUnload)
  })

  return {
    auth,
    isEdit,
    original,
    categories,
    loading,
    loadError,
    saving,
    serverError,
    cover,
    previewUrl,
    fileInput,
    form,
    errors,
    backLocation,
    chooseCover,
    removeCover,
    previewFailed,
    submit,
    load,
    coverUnauthorized,
  }
}

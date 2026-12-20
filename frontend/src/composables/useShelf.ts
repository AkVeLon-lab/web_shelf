import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getCategories, getFriendItems, getOwnItems } from '@/api/items'
import { getFriendshipProfile } from '@/api/friendships'
import { ApiError, getErrorMessage } from '@/api/http'
import { readShelfQuery, writeShelfQuery } from '@/lib/shelf-query'
import { useAuthStore } from '@/stores/auth'
import { useSessionExpiry } from './useSessionExpiry'
import type { Category, ItemsPage, ItemType, ShelfFilters } from '@/types/items'
import type { FriendshipProfile } from '@/types/friendships'

export function useShelf() {
  const route = useRoute()
  const router = useRouter()
  const auth = useAuthStore()
  const { expireSession } = useSessionExpiry()
  const isFriendShelf = computed(() => route.name === 'friend-shelf')
  const friendProfile = ref<FriendshipProfile | null>(null)
  const filters = computed(() => readShelfQuery(route.query))
  const searchInput = ref(filters.value.search)
  const genreInput = ref(filters.value.category_id?.toString() ?? '')
  const data = ref<ItemsPage | null>(null)
  const loading = ref(true)
  const error = ref('')
  const categories = ref<Category[]>([])
  const categoriesLoading = ref(true)
  const categoriesError = ref('')
  const hasFilters = computed(() => Boolean(filters.value.search || filters.value.category_id))
  const categoryNames = computed(
    () => new Map(categories.value.map((genre) => [genre.id, genre.name])),
  )
  const unknownGenre = computed(
    () => filters.value.category_id && !categoryNames.value.has(filters.value.category_id),
  )
  let itemsController: AbortController | null = null
  let categoriesController: AbortController | null = null
  let itemsRequest = 0
  let categoriesRequest = 0

  async function navigate(changes: Partial<ShelfFilters>, replace = false) {
    const query = writeShelfQuery({ ...filters.value, ...changes })
    const target = isFriendShelf.value
      ? { name: 'friend-shelf', params: { id: route.params.id }, query }
      : { name: 'shelf', query }

    if (router.resolve(target).fullPath === route.fullPath) {
      await loadItems()
    } else if (replace) {
      await router.replace(target)
    } else {
      await router.push(target)
    }
  }

  async function loadItems() {
    if (!auth.token || (route.name !== 'shelf' && !isFriendShelf.value)) return

    const requestId = ++itemsRequest
    itemsController?.abort()
    const controller = new AbortController()
    itemsController = controller
    const requestToken = auth.token
    const requestedFilters = { ...filters.value }
    loading.value = true
    error.value = ''
    data.value = null
    friendProfile.value = null

    try {
      const ownerId = Number(route.params.id)
      const friendShelf = isFriendShelf.value
      if (friendShelf) {
        if (!Number.isInteger(ownerId) || ownerId < 1 || ownerId > 2_147_483_647) {
          throw new ApiError('Полка недоступна.', 404)
        }
        const profile = await getFriendshipProfile(ownerId, requestToken, controller.signal)
        if (controller.signal.aborted || requestId !== itemsRequest || auth.token !== requestToken)
          return
        if (profile.relationship.status === 'self') {
          await router.replace({ name: 'shelf', query: writeShelfQuery(requestedFilters) })
          return
        }
        if (!profile.can_view_shelf || profile.relationship.status !== 'accepted') {
          throw new ApiError('Полка доступна только после принятия заявки в друзья.', 403)
        }
        friendProfile.value = profile
      }
      const page = friendShelf
        ? await getFriendItems(ownerId, requestedFilters, requestToken, controller.signal)
        : await getOwnItems(requestedFilters, requestToken, controller.signal)
      if (controller.signal.aborted || requestId !== itemsRequest || auth.token !== requestToken)
        return

      const lastPage = Math.max(1, page.pages)
      if (requestedFilters.page > lastPage) {
        await navigate({ page: lastPage }, true)
        return
      }

      data.value = page
    } catch (cause) {
      if (controller.signal.aborted || requestId !== itemsRequest || auth.token !== requestToken)
        return
      friendProfile.value = null
      if (cause instanceof ApiError && cause.status === 401) {
        await expireSession(requestToken)
        return
      }
      error.value =
        isFriendShelf.value && cause instanceof ApiError && cause.status === 404
          ? 'Полка недоступна: пользователь не найден или доступ к коллекции закрыт.'
          : getErrorMessage(cause)
    } finally {
      if (requestId === itemsRequest) loading.value = false
    }
  }

  async function loadCategories() {
    const requestId = ++categoriesRequest
    categoriesController?.abort()
    const controller = new AbortController()
    categoriesController = controller
    categoriesLoading.value = true
    categoriesError.value = ''

    try {
      const result = await getCategories(controller.signal)
      if (!controller.signal.aborted && requestId === categoriesRequest) {
        categories.value = result
      }
    } catch (cause) {
      if (!controller.signal.aborted && requestId === categoriesRequest) {
        categoriesError.value = getErrorMessage(cause)
      }
    } finally {
      if (requestId === categoriesRequest) categoriesLoading.value = false
    }
  }

  function applyFilters() {
    return navigate({
      search: searchInput.value.trim(),
      category_id: genreInput.value ? Number(genreInput.value) : undefined,
      page: 1,
    })
  }

  function clearFilters() {
    searchInput.value = ''
    genreInput.value = ''
    return navigate({ search: '', category_id: undefined, page: 1 })
  }

  function selectType(itemType: ItemType) {
    return navigate({ item_type: itemType, page: 1 })
  }

  function selectPage(page: number) {
    if (loading.value || !data.value || page < 1 || page > data.value.pages) return
    return navigate({ page })
  }

  watch(
    [
      () => filters.value.item_type,
      () => filters.value.search,
      () => filters.value.category_id,
      () => filters.value.page,
      () => route.params.id,
    ],
    () => {
      const next = filters.value
      searchInput.value = next.search
      genreInput.value = next.category_id?.toString() ?? ''
      void loadItems()
    },
    { immediate: true },
  )
  onMounted(() => void loadCategories())
  onBeforeUnmount(() => {
    itemsRequest++
    categoriesRequest++
    itemsController?.abort()
    categoriesController?.abort()
  })

  return {
    auth,
    isFriendShelf,
    friendProfile,
    filters,
    searchInput,
    genreInput,
    data,
    loading,
    error,
    categories,
    categoriesLoading,
    categoriesError,
    categoryNames,
    unknownGenre,
    hasFilters,
    applyFilters,
    clearFilters,
    selectType,
    selectPage,
    loadItems,
    loadCategories,
    expireSession,
  }
}

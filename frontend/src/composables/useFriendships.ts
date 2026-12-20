import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  changeFriendship,
  getFriendshipProfile,
  getOwnFriendships,
  searchFriendshipUser,
} from '@/api/friendships'
import { ApiError, getErrorMessage } from '@/api/http'
import {
  friendshipActions,
  friendshipPerson,
  friendshipSection,
  friendshipSuccessMessages,
} from '@/lib/friendships'
import { useAuthStore } from '@/stores/auth'
import { useSessionExpiry } from './useSessionExpiry'
import type {
  Friendship,
  FriendshipAction,
  FriendshipPerson,
  FriendsSection,
  PendingFriendshipAction,
} from '@/types/friendships'

export function useFriendships() {
  const auth = useAuthStore()
  const { expireSession } = useSessionExpiry()
  const section = ref<FriendsSection>('accepted')
  const entries = ref<Friendship[]>([])
  const listLoading = ref(true)
  const listError = ref('')
  const searchInput = ref('')
  const searchLoading = ref(false)
  const searchError = ref('')
  const emailError = ref('')
  const searchMessage = ref('')
  const foundPerson = ref<FriendshipPerson | null>(null)
  const pendingAction = ref<PendingFriendshipAction | null>(null)
  const refreshing = ref(false)
  const needsRefresh = ref(false)
  const actionError = ref('')
  const successMessage = ref('')
  const removeTarget = ref<FriendshipPerson | null>(null)
  const busy = computed(() => pendingAction.value !== null)
  const actionsDisabled = computed(
    () =>
      busy.value ||
      refreshing.value ||
      needsRefresh.value ||
      listLoading.value ||
      Boolean(listError.value) ||
      searchLoading.value,
  )
  const groups = computed(() => {
    const result: Record<FriendsSection, FriendshipPerson[]> = {
      accepted: [],
      incoming: [],
      outgoing: [],
      rejected: [],
    }
    if (!auth.user) return result
    for (const entry of entries.value) {
      const person = friendshipPerson(entry, auth.user.id)
      result[friendshipSection(person)].push(person)
    }
    return result
  })
  let disposed = false
  let listController: AbortController | null = null
  let searchController: AbortController | null = null
  let listRequest = 0
  let searchRequest = 0

  function current(token: string): boolean {
    return !disposed && auth.token === token
  }

  async function loadList(): Promise<boolean> {
    if (!auth.token || !auth.user) return false
    const token = auth.token
    const requestId = ++listRequest
    listController?.abort()
    const controller = new AbortController()
    listController = controller
    listLoading.value = true
    listError.value = ''
    try {
      const data = await getOwnFriendships(auth.user.id, token, controller.signal)
      if (!current(token) || controller.signal.aborted || requestId !== listRequest) return false
      entries.value = data
      return true
    } catch (cause) {
      if (!current(token) || controller.signal.aborted || requestId !== listRequest) return false
      if (cause instanceof ApiError && cause.status === 401) await expireSession(token)
      else listError.value = getErrorMessage(cause)
      return false
    } finally {
      if (current(token) && requestId === listRequest) listLoading.value = false
    }
  }

  async function reloadFoundPerson(): Promise<boolean> {
    if (!foundPerson.value || !auth.token) return true
    const person = foundPerson.value
    const token = auth.token
    const requestId = ++searchRequest
    searchController?.abort()
    const controller = new AbortController()
    searchController = controller
    searchLoading.value = true
    searchError.value = ''
    try {
      const profile = await getFriendshipProfile(person.user.id, token, controller.signal)
      if (!current(token) || controller.signal.aborted || requestId !== searchRequest) return false
      foundPerson.value = {
        user: { ...person.user, full_name: profile.user.full_name },
        relationship: profile.relationship,
      }
      return true
    } catch (cause) {
      if (!current(token) || controller.signal.aborted || requestId !== searchRequest) return false
      if (cause instanceof ApiError && cause.status === 401) await expireSession(token)
      else if (cause instanceof ApiError && cause.status === 404) {
        foundPerson.value = null
        searchMessage.value = 'Пользователь больше недоступен.'
        return true
      } else searchError.value = getErrorMessage(cause)
      return false
    } finally {
      if (current(token) && requestId === searchRequest) searchLoading.value = false
    }
  }

  async function refreshData() {
    if (!auth.token || refreshing.value) return
    const token = auth.token
    refreshing.value = true
    try {
      const [listReady, profileReady] = await Promise.all([loadList(), reloadFoundPerson()])
      if (!current(token)) return
      needsRefresh.value = !listReady || !profileReady
      if (!needsRefresh.value) actionError.value = ''
    } finally {
      if (current(token)) refreshing.value = false
    }
  }

  async function refresh() {
    if (busy.value || refreshing.value) return
    // Завершаем старый поиск до сверки результатов последнего действия.
    searchRequest++
    searchController?.abort()
    searchLoading.value = false
    await refreshData()
  }

  async function search() {
    if (!auth.token || busy.value || refreshing.value) return
    searchRequest++
    searchController?.abort()
    searchLoading.value = false
    foundPerson.value = null
    searchMessage.value = ''
    searchError.value = ''
    emailError.value = ''
    const email = searchInput.value.trim()
    if (!email || email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailError.value = 'Введите полный email, например name@example.com.'
      return
    }
    const token = auth.token
    const requestId = searchRequest
    const controller = new AbortController()
    searchController = controller
    searchLoading.value = true
    try {
      const user = await searchFriendshipUser(email, token, controller.signal)
      if (!current(token) || controller.signal.aborted || requestId !== searchRequest) return
      const profile = await getFriendshipProfile(user.id, token, controller.signal)
      if (!current(token) || controller.signal.aborted || requestId !== searchRequest) return
      foundPerson.value = {
        user: { ...user, full_name: profile.user.full_name },
        relationship: profile.relationship,
      }
    } catch (cause) {
      if (!current(token) || controller.signal.aborted || requestId !== searchRequest) return
      if (cause instanceof ApiError && cause.status === 401) await expireSession(token)
      else if (cause instanceof ApiError && cause.status === 404) {
        searchMessage.value = 'Пользователь с таким email не найден.'
      } else searchError.value = getErrorMessage(cause)
    } finally {
      if (current(token) && requestId === searchRequest) searchLoading.value = false
    }
  }

  async function mutate(person: FriendshipPerson, action: FriendshipAction) {
    if (
      actionsDisabled.value ||
      !auth.token ||
      !friendshipActions(person.relationship).includes(action)
    )
      return
    const token = auth.token
    pendingAction.value = { userId: person.user.id, action }
    actionError.value = ''
    successMessage.value = ''
    try {
      await changeFriendship(action, person.user.id, person.relationship.id, token)
      if (!current(token)) return
      successMessage.value = friendshipSuccessMessages[action]
      removeTarget.value = null
      // Не меняем отношения оптимистично: перечитываем список и результат поиска.
      needsRefresh.value = true
      await refreshData()
    } catch (cause) {
      if (!current(token)) return
      if (cause instanceof ApiError && cause.status === 401) {
        await expireSession(token)
        return
      }
      needsRefresh.value = true
      const uncertain = cause instanceof ApiError && (cause.status === 0 || cause.status >= 500)
      actionError.value = uncertain
        ? 'Не удалось подтвердить результат: действие могло сохраниться. Обновите данные перед повторной попыткой.'
        : `${getErrorMessage(cause)} Обновите данные перед следующим действием.`
    } finally {
      if (current(token)) pendingAction.value = null
    }
  }

  function act(person: FriendshipPerson, action: FriendshipAction) {
    if (actionsDisabled.value) return
    if (action === 'remove') {
      actionError.value = ''
      removeTarget.value = person
    } else {
      void mutate(person, action)
    }
  }

  function closeRemove() {
    if (!busy.value) removeTarget.value = null
  }

  function confirmRemove() {
    if (removeTarget.value) void mutate(removeTarget.value, 'remove')
  }

  watch(searchInput, () => {
    searchRequest++
    searchController?.abort()
    searchLoading.value = false
    foundPerson.value = null
    searchError.value = ''
    emailError.value = ''
    searchMessage.value = ''
  })
  onMounted(() => void loadList())
  onBeforeUnmount(() => {
    disposed = true
    listController?.abort()
    searchController?.abort()
  })

  return {
    section,
    groups,
    listLoading,
    listError,
    searchInput,
    searchLoading,
    searchError,
    emailError,
    searchMessage,
    foundPerson,
    pendingAction,
    busy,
    refreshing,
    needsRefresh,
    actionsDisabled,
    actionError,
    successMessage,
    removeTarget,
    search,
    refresh,
    act,
    closeRemove,
    confirmRemove,
  }
}

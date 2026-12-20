import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute } from 'vue-router'
import { getFriendshipProfile } from '@/api/friendships'
import { ApiError, getErrorMessage } from '@/api/http'
import { getItem } from '@/api/items'
import { createLoanRequest, findMatchingLoanRequest } from '@/api/loans'
import { tomorrowInIrkutsk, validateLoanPeriod } from '@/lib/loan-dates'
import { readShelfQuery, writeShelfQuery } from '@/lib/shelf-query'
import { useAuthStore } from '@/stores/auth'
import { useSessionExpiry } from './useSessionExpiry'
import type { ItemDetails } from '@/types/items'
import type { LoanRequestPayload, LoanRequestResult } from '@/types/loans'

export function useLoanRequest() {
  const route = useRoute()
  const auth = useAuthStore()
  const { expireSession } = useSessionExpiry()
  const item = ref<ItemDetails | null>(null)
  const ownerName = ref('')
  const loading = ref(true)
  const loadError = ref('')
  const saving = ref(false)
  const checking = ref(false)
  const serverError = ref('')
  const checkMessage = ref('')
  const uncertain = ref(false)
  const matched = ref(false)
  const result = ref<LoanRequestResult | null>(null)
  const minimum = ref(tomorrowInIrkutsk())
  const form = reactive({ issued_at: '', due_at: '' })
  const submitted = ref(false)
  const errors = computed(() =>
    submitted.value ? validateLoanPeriod(form.issued_at, form.due_at, minimum.value) : {},
  )
  const locked = computed(() => saving.value || checking.value || uncertain.value || !!result.value)
  const backLocation = computed(() =>
    item.value
      ? {
          name: 'friend-shelf',
          params: { id: item.value.owner_id },
          query: writeShelfQuery(readShelfQuery(route.query)),
        }
      : { name: 'friends' },
  )
  let disposed = false
  let controller: AbortController | null = null
  let loadId = 0
  let attempted: LoanRequestPayload | null = null

  function updateCalendar() {
    minimum.value = tomorrowInIrkutsk()
  }

  async function load() {
    if (!auth.token || saving.value || uncertain.value || result.value) return
    const requestId = ++loadId
    controller?.abort()
    controller = new AbortController()
    const { signal } = controller
    const token = auth.token
    loading.value = true
    loadError.value = ''
    item.value = null
    ownerName.value = ''
    try {
      const id = Number(route.params.id)
      if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647)
        throw new ApiError('Вещь недоступна.', 404)
      const details = await getItem(id, token, signal)
      if (signal.aborted || disposed || requestId !== loadId || auth.token !== token) return
      if (details.id !== id || details.owner_id === auth.user?.id)
        throw new ApiError('Запросить бронь можно только на вещь друга.', 403)
      const profile = await getFriendshipProfile(details.owner_id, token, signal)
      if (signal.aborted || disposed || requestId !== loadId || auth.token !== token) return
      if (!profile.can_view_shelf || profile.relationship.status !== 'accepted')
        throw new ApiError('Для запроса бронирования нужна принятая дружба.', 403)
      item.value = details
      ownerName.value = profile.user.full_name
    } catch (cause) {
      if (signal.aborted || disposed || requestId !== loadId || auth.token !== token) return
      if (cause instanceof ApiError && cause.status === 401) await expireSession(token)
      else
        loadError.value =
          cause instanceof ApiError && cause.status === 404
            ? 'Вещь недоступна: она снята с полки, не найдена или доступ к полке закрыт.'
            : getErrorMessage(cause)
    } finally {
      if (!disposed && requestId === loadId) loading.value = false
    }
  }

  async function submit() {
    if (
      locked.value ||
      loading.value ||
      loadError.value ||
      !item.value ||
      !auth.token ||
      !auth.user
    )
      return
    updateCalendar()
    submitted.value = true
    serverError.value = ''
    const firstError = errors.value.issued_at ? 'issued_at' : errors.value.due_at ? 'due_at' : ''
    if (firstError) {
      await nextTick()
      document.getElementById(`loan-${firstError}`)?.focus()
      return
    }
    const token = auth.token
    const borrowerId = auth.user.id
    attempted = { item_id: item.value.id, issued_at: form.issued_at, due_at: form.due_at }
    saving.value = true
    try {
      const saved = await createLoanRequest(attempted, borrowerId, token)
      if (disposed || auth.token !== token) return
      result.value = saved
    } catch (cause) {
      if (disposed || auth.token !== token) return
      if (cause instanceof ApiError && cause.status === 401) {
        await expireSession(token)
      } else if (
        !(cause instanceof ApiError) ||
        cause.status === 0 ||
        cause.status === 408 ||
        cause.status >= 500 ||
        cause.status < 400
      ) {
        uncertain.value = true
        serverError.value =
          'Не удалось подтвердить отправку. Запрос мог сохраниться. Не отправляйте его повторно: сначала нажмите «Проверить отправку».'
      } else {
        serverError.value =
          cause.status === 404
            ? 'Вещь больше недоступна или дружба прекращена. Вернитесь к полке и обновите данные.'
            : getErrorMessage(cause)
        if (cause.status === 403 || cause.status === 404) loadError.value = serverError.value
      }
    } finally {
      if (!disposed) saving.value = false
    }
  }

  async function checkSubmission() {
    if (!uncertain.value || checking.value || !attempted || !auth.token || !auth.user) return
    controller?.abort()
    controller = new AbortController()
    const { signal } = controller
    const token = auth.token
    checking.value = true
    checkMessage.value = ''
    try {
      const found = await findMatchingLoanRequest(attempted, auth.user.id, token, signal)
      if (disposed || signal.aborted || auth.token !== token) return
      if (found) {
        result.value = found
        matched.value = true
        serverError.value = ''
      } else {
        checkMessage.value =
          'Запрос на эту вещь и даты пока не найден. Это не гарантирует, что отправка не завершится позже. Повторите проверку, не создавая новый запрос.'
      }
    } catch (cause) {
      if (disposed || signal.aborted || auth.token !== token) return
      if (cause instanceof ApiError && cause.status === 401) await expireSession(token)
      else checkMessage.value = `Не удалось проверить отправку. ${getErrorMessage(cause)}`
    } finally {
      if (!disposed) checking.value = false
    }
  }

  function canLeave() {
    if (!auth.isAuthenticated || result.value) return true
    if (saving.value) return false
    if (uncertain.value)
      return window.confirm(
        'Результат отправки ещё не подтверждён. Уйти? Не создавайте повторный запрос без проверки.',
      )
    return !(form.issued_at || form.due_at) || window.confirm('Выйти без отправки запроса?')
  }

  function beforeUnload(event: BeforeUnloadEvent) {
    if (!result.value && (saving.value || uncertain.value || form.issued_at || form.due_at)) {
      event.preventDefault()
      event.returnValue = ''
    }
  }

  onBeforeRouteLeave(canLeave)
  onBeforeRouteUpdate((to, from) => to.params.id === from.params.id || canLeave())
  onMounted(() => {
    void load()
    window.addEventListener('focus', updateCalendar)
    window.addEventListener('beforeunload', beforeUnload)
  })
  onBeforeUnmount(() => {
    disposed = true
    loadId++
    controller?.abort()
    window.removeEventListener('focus', updateCalendar)
    window.removeEventListener('beforeunload', beforeUnload)
  })

  return {
    auth,
    item,
    ownerName,
    loading,
    loadError,
    saving,
    checking,
    serverError,
    checkMessage,
    uncertain,
    matched,
    result,
    minimum,
    form,
    errors,
    locked,
    backLocation,
    load,
    submit,
    checkSubmission,
    expireSession,
  }
}

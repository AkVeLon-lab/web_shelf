import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute } from 'vue-router'
import { changeLoanRequest, getLoanRequest, getLoanRequests } from '@/api/loans'
import { ApiError, getErrorMessage } from '@/api/http'
import {
  loanActionSuccess,
  loanBookingActions,
  loanRequestActions,
  loanStatusLabels,
  readBookingsQuery,
  readLoanQuery,
} from '@/lib/loans'
import { useAuthStore } from '@/stores/auth'
import { useSessionExpiry } from './useSessionExpiry'
import type { LoanAction, LoanEntry, LoanRole, LoansPage, LoanStatus } from '@/types/loans'

export function useLoanRequests(mode: 'requests' | 'bookings' = 'requests') {
  const route = useRoute()
  const auth = useAuthStore()
  const { expireSession } = useSessionExpiry()
  const readQuery = mode === 'bookings' ? readBookingsQuery : readLoanQuery
  const filters = reactive(readQuery(route.query))
  const entryLabel = mode === 'bookings' ? 'Договорённость' : 'Запрос'
  const data = ref<LoansPage | null>(null)
  const loading = ref(true)
  const loadError = ref('')
  const actionError = ref('')
  const successMessage = ref('')
  const reconciliationMessage = ref('')
  const needsRefresh = ref(false)
  const refreshing = ref(false)
  const pendingAction = ref<{ id: number; action: LoanAction } | null>(null)
  const target = ref<{ loan: LoanEntry; action: LoanAction } | null>(null)
  const now = ref(Date.now())
  const busy = computed(() => pendingAction.value !== null)
  const actionsDisabled = computed(
    () =>
      busy.value || loading.value || refreshing.value || needsRefresh.value || !!loadError.value,
  )
  let disposed = false
  let controller: AbortController | null = null
  let refreshController: AbortController | null = null
  let requestId = 0
  let failedLoanId: number | null = null
  let clock: number | undefined

  function current(token: string) {
    return !disposed && auth.token === token
  }

  function updateClock() {
    now.value = Date.now()
  }

  async function loadList(): Promise<boolean> {
    if (!auth.token || !auth.user) return false
    const token = auth.token
    const viewerId = auth.user.id
    const currentRequest = ++requestId
    controller?.abort()
    controller = new AbortController()
    const { signal } = controller
    loading.value = true
    loadError.value = ''
    data.value = null
    try {
      let page = await getLoanRequests({ ...filters }, viewerId, token, signal)
      if (!current(token) || signal.aborted || currentRequest !== requestId) return false
      const lastPage = Math.max(1, page.pages)
      if (filters.page > lastPage) {
        filters.page = lastPage
        page = await getLoanRequests({ ...filters }, viewerId, token, signal)
        if (!current(token) || signal.aborted || currentRequest !== requestId) return false
      }
      data.value = page
      updateClock()
      return true
    } catch (cause) {
      if (!current(token) || signal.aborted || currentRequest !== requestId) return false
      if (cause instanceof ApiError && cause.status === 401) await expireSession(token)
      else loadError.value = getErrorMessage(cause)
      return false
    } finally {
      if (current(token) && currentRequest === requestId) loading.value = false
    }
  }

  async function refresh() {
    if (busy.value || refreshing.value || !auth.token || !auth.user) return
    const token = auth.token
    refreshing.value = true
    target.value = null
    refreshController?.abort()
    refreshController = new AbortController()
    const { signal } = refreshController
    let reconciled = failedLoanId === null
    try {
      if (failedLoanId !== null) {
        try {
          const loan = await getLoanRequest(failedLoanId, auth.user.id, token, signal)
          if (!current(token) || signal.aborted) return
          reconciliationMessage.value = `${entryLabel} № ${loan.id}: ${loanStatusLabels[loan.status]}.`
          reconciled = true
        } catch (cause) {
          if (!current(token) || signal.aborted) return
          if (cause instanceof ApiError && cause.status === 401) {
            await expireSession(token)
            return
          }
          if (cause instanceof ApiError && cause.status === 404) {
            reconciliationMessage.value =
              'Данные договорённости больше недоступны. Список будет обновлён.'
            reconciled = true
          } else
            actionError.value = `Не удалось сверить состояние запроса. ${getErrorMessage(cause)}`
        }
      }
      const loaded = await loadList()
      if (!current(token)) return
      needsRefresh.value = !reconciled || !loaded
      if (!needsRefresh.value) {
        actionError.value = ''
        failedLoanId = null
      }
    } finally {
      if (current(token)) refreshing.value = false
    }
  }

  async function selectRole(role: LoanRole) {
    if (busy.value || refreshing.value || role === filters.role) return
    target.value = null
    filters.role = role
    filters.page = 1
    await loadList()
  }

  async function selectStatus(status: LoanStatus | '') {
    if (busy.value || refreshing.value) return
    target.value = null
    filters.status = status
    filters.page = 1
    await loadList()
  }

  async function selectPage(page: number) {
    if (
      busy.value ||
      refreshing.value ||
      loading.value ||
      !data.value ||
      page < 1 ||
      page > data.value.pages
    )
      return
    filters.page = page
    await loadList()
  }

  function actions(loan: LoanEntry) {
    const allowedActions = mode === 'bookings' ? loanBookingActions : loanRequestActions
    return auth.user ? allowedActions(loan, auth.user.id, filters.role, now.value) : []
  }

  function chooseAction(loan: LoanEntry, action: LoanAction) {
    updateClock()
    if (actionsDisabled.value || !actions(loan).includes(action)) return
    target.value = { loan, action }
  }

  function closeDialog() {
    if (!busy.value) target.value = null
  }

  async function confirmAction() {
    updateClock()
    const selected = target.value
    if (!selected || actionsDisabled.value || !auth.token || !auth.user) return
    if (!actions(selected.loan).includes(selected.action)) {
      target.value = null
      needsRefresh.value = true
      actionError.value = 'Действие больше недоступно. Обновите данные.'
      return
    }
    const token = auth.token
    pendingAction.value = { id: selected.loan.id, action: selected.action }
    actionError.value = ''
    successMessage.value = ''
    reconciliationMessage.value = ''
    try {
      await changeLoanRequest(selected.loan.id, selected.action, auth.user.id, token)
      if (!current(token)) return
      successMessage.value = `${entryLabel} № ${selected.loan.id}. ${loanActionSuccess[selected.action]}`
      target.value = null
      needsRefresh.value = true
      // Перечитываем список, а не подменяем статус локально.
      if (await loadList()) {
        if (current(token)) needsRefresh.value = false
      }
    } catch (cause) {
      if (!current(token)) return
      if (cause instanceof ApiError && cause.status === 401) {
        await expireSession(token)
        return
      }
      target.value = null
      failedLoanId = selected.loan.id
      needsRefresh.value = true
      const uncertain =
        !(cause instanceof ApiError) ||
        cause.status < 400 ||
        cause.status === 408 ||
        cause.status >= 500
      actionError.value = uncertain
        ? 'Не удалось подтвердить результат: действие могло сохраниться. Нажмите «Обновить данные» перед следующим действием.'
        : `${getErrorMessage(cause)} Нажмите «Обновить данные» перед следующим действием.`
    } finally {
      if (current(token)) pendingAction.value = null
    }
  }

  function canLeave() {
    return !auth.isAuthenticated || !busy.value
  }

  function beforeUnload(event: BeforeUnloadEvent) {
    if (busy.value) {
      event.preventDefault()
      event.returnValue = ''
    }
  }

  watch(
    () => route.query,
    () => {
      Object.assign(filters, readQuery(route.query))
      target.value = null
      void loadList()
    },
  )
  onBeforeRouteLeave(canLeave)
  onBeforeRouteUpdate(canLeave)
  onMounted(() => {
    void loadList()
    // Только локальные часы для доступности кнопок, без запросов к серверу.
    clock = window.setInterval(updateClock, 1000)
    window.addEventListener('focus', updateClock)
    window.addEventListener('beforeunload', beforeUnload)
  })
  onBeforeUnmount(() => {
    disposed = true
    requestId++
    controller?.abort()
    refreshController?.abort()
    window.clearInterval(clock)
    window.removeEventListener('focus', updateClock)
    window.removeEventListener('beforeunload', beforeUnload)
  })

  return {
    filters,
    data,
    loading,
    loadError,
    actionError,
    successMessage,
    reconciliationMessage,
    needsRefresh,
    refreshing,
    busy,
    pendingAction,
    target,
    actionsDisabled,
    now,
    refresh,
    selectRole,
    selectStatus,
    selectPage,
    actions,
    chooseAction,
    closeDialog,
    confirmAction,
  }
}

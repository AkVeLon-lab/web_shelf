<script setup lang="ts">
import { RouterLink } from 'vue-router'
import LoanActionDialog from '@/components/LoanActionDialog.vue'
import LoanTimingNotice from '@/components/LoanTimingNotice.vue'
import { useLoanRequests } from '@/composables/useLoanRequests'
import { formatLoanDate, formatLoanDeadline } from '@/lib/loan-dates'
import { loanActionLabel, loanLifecycleNeedsRefresh, loanStatusLabels } from '@/lib/loans'
import type { LoanStatus } from '@/types/loans'

const {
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
} = useLoanRequests()

const statuses: { value: LoanStatus | ''; label: string }[] = [
  { value: 'pending', label: 'Ожидают решения' },
  { value: 'confirmed', label: 'Подтверждены' },
  { value: 'rejected', label: 'Отклонены' },
  { value: 'cancelled', label: 'Отменены' },
  { value: '', label: 'Все состояния' },
]
</script>

<template>
  <header class="page-heading friends-heading">
    <div>
      <h1>Запросы</h1>
      <p class="page-description">Входящие запросы на ваши вещи и ваши запросы друзьям.</p>
    </div>
    <button
      class="button button-secondary"
      type="button"
      :disabled="busy || refreshing || loading"
      @click="refresh"
    >
      {{ refreshing ? 'Обновляем…' : 'Обновить данные' }}
    </button>
  </header>

  <div v-if="successMessage" class="notice friends-feedback" role="status">
    <p>{{ successMessage }}</p>
    <button class="text-button" type="button" @click="successMessage = ''">Закрыть</button>
  </div>
  <p v-if="actionError" class="notice notice-error requests-feedback" role="alert">
    {{ actionError }}
  </p>
  <p
    v-else-if="needsRefresh && !refreshing && !busy"
    class="notice notice-error requests-feedback"
    role="alert"
  >
    Обновите данные перед следующим действием.
  </p>
  <p v-if="reconciliationMessage" class="notice requests-feedback" role="status">
    {{ reconciliationMessage }}
  </p>

  <div class="friends-sections" role="group" aria-label="Направление запросов">
    <button
      type="button"
      :aria-pressed="filters.role === 'owner'"
      :disabled="busy || refreshing"
      @click="selectRole('owner')"
    >
      Входящие
    </button>
    <button
      type="button"
      :aria-pressed="filters.role === 'borrower'"
      :disabled="busy || refreshing"
      @click="selectRole('borrower')"
    >
      Мои запросы
    </button>
  </div>
  <div class="requests-toolbar">
    <div class="form-field">
      <label for="request-status">Состояние</label>
      <select
        id="request-status"
        class="text-input"
        :value="filters.status"
        :disabled="busy || refreshing"
        @change="selectStatus(($event.target as HTMLSelectElement).value as LoanStatus | '')"
      >
        <option
          v-if="filters.status && !statuses.some((status) => status.value === filters.status)"
          :value="filters.status"
        >
          {{ loanStatusLabels[filters.status] }}
        </option>
        <option v-for="status in statuses" :key="status.value" :value="status.value">
          {{ status.label }}
        </option>
      </select>
    </div>
    <p class="field-hint">Один запрос — один экземпляр. Без подтверждения резерв не создаётся.</p>
  </div>

  <section
    class="requests-results"
    :aria-busy="loading || refreshing"
    aria-labelledby="requests-title"
  >
    <h2 id="requests-title" class="visually-hidden">
      {{ filters.role === 'owner' ? 'Входящие запросы' : 'Мои запросы' }}
    </h2>
    <p class="requests-count" role="status">
      {{
        loading
          ? 'Загружаем запросы…'
          : loadError
            ? 'Запросы недоступны'
            : `Запросов: ${data?.total ?? 0}`
      }}
    </p>
    <div v-if="loadError" class="shelf-state" role="alert">
      <h3>Не удалось загрузить запросы</h3>
      <p>{{ loadError }}</p>
      <button
        class="button button-secondary"
        type="button"
        :disabled="busy || refreshing"
        @click="refresh"
      >
        Повторить загрузку
      </button>
    </div>
    <template v-else-if="!loading && data">
      <ul v-if="data.items.length" class="request-list">
        <li v-for="loan in data.items" :key="loan.id">
          <article class="request-card" :aria-labelledby="`request-${loan.id}-title`">
            <div class="request-details">
              <p class="request-number">
                Запрос № {{ loan.id }} · {{ loan.item.item_type === 'book' ? 'Книга' : 'Фильм' }}
              </p>
              <h3 :id="`request-${loan.id}-title`">{{ loan.item.title }}</h3>
              <p>
                {{ filters.role === 'owner' ? 'Заёмщик' : 'Владелец' }}:
                {{ filters.role === 'owner' ? loan.borrower.full_name : loan.item.owner.full_name }}
              </p>
              <p>
                {{ formatLoanDate(loan.issued_at) }} — {{ formatLoanDate(loan.due_at) }},
                включительно.
              </p>
              <p v-if="loan.item.archived_at" class="field-hint">
                Вещь снята с полки. История и подтверждённые обязательства сохраняются.
              </p>
            </div>
            <div class="request-decision">
              <p class="request-status">{{ loanStatusLabels[loan.status] }}</p>
              <p v-if="loan.status === 'pending'" class="field-hint">
                {{
                  loan.response_deadline_at && now < Date.parse(loan.response_deadline_at)
                    ? `Ответ владельца до ${formatLoanDeadline(loan.response_deadline_at)} по Иркутску.`
                    : 'Срок ответа истёк. Обновите данные для проверки статуса.'
                }}
              </p>
              <p
                v-else-if="
                  loan.status === 'confirmed' &&
                  !loan.is_waiting_for_return &&
                  !loanLifecycleNeedsRefresh(loan, now)
                "
                class="field-hint"
              >
                Один экземпляр зарезервирован. До начала периода заёмщик может отменить бронь.
              </p>
              <LoanTimingNotice :loan="loan" :role="filters.role" :now="now" />
              <RouterLink
                v-if="
                  loan.status === 'confirmed' ||
                  loan.status === 'active' ||
                  loan.status === 'returned' ||
                  loan.status === 'awaiting_response'
                "
                class="loan-details-link"
                :to="{ name: 'loans', query: { role: filters.role, status: loan.status } }"
                >Брони и выдачи</RouterLink
              >
              <div
                v-if="actions(loan).length"
                class="request-actions"
                role="group"
                :aria-label="`Действия с запросом № ${loan.id}`"
              >
                <button
                  v-for="action in actions(loan)"
                  :key="action"
                  class="button"
                  :class="action === 'confirm' ? 'button-primary' : 'button-secondary'"
                  type="button"
                  :disabled="actionsDisabled"
                  @click="chooseAction(loan, action)"
                >
                  {{
                    pendingAction?.id === loan.id && pendingAction.action === action
                      ? 'Сохраняем…'
                      : loanActionLabel(action, loan)
                  }}
                </button>
              </div>
            </div>
          </article>
        </li>
      </ul>
      <div v-else class="shelf-state">
        <h3>Запросов в этом состоянии нет</h3>
        <p>
          {{
            filters.role === 'owner'
              ? 'Здесь появятся запросы на ваши вещи.'
              : 'Запросить бронь можно с полки принятого друга.'
          }}
        </p>
      </div>
      <nav v-if="data.pages > 1" class="shelf-pagination" aria-label="Страницы запросов">
        <button
          class="button button-secondary"
          type="button"
          :disabled="busy || refreshing || data.page <= 1"
          @click="selectPage(data.page - 1)"
        >
          Назад
        </button>
        <p aria-live="polite">
          Страница <strong>{{ data.page }}</strong> из {{ data.pages }}
        </p>
        <button
          class="button button-secondary"
          type="button"
          :disabled="busy || refreshing || data.page >= data.pages"
          @click="selectPage(data.page + 1)"
        >
          Далее
        </button>
      </nav>
    </template>
  </section>
  <LoanActionDialog
    :target="target"
    :busy="busy"
    :expired="Boolean(target && !actions(target.loan).includes(target.action))"
    :disabled="actionsDisabled || Boolean(target && !actions(target.loan).includes(target.action))"
    @close="closeDialog"
    @confirm="confirmAction"
  />
</template>

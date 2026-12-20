<script setup lang="ts">
import { computed } from 'vue'
import LoanActionDialog from '@/components/LoanActionDialog.vue'
import LoanTimingNotice from '@/components/LoanTimingNotice.vue'
import { useLoanRequests } from '@/composables/useLoanRequests'
import { formatLoanDate } from '@/lib/loan-dates'
import { loanActionLabel, loanStatusLabels } from '@/lib/loans'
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
} = useLoanRequests('bookings')

type Section = 'active' | 'bookings' | 'history'
const section = computed<Section>(() =>
  filters.status === 'active'
    ? 'active'
    : filters.status === 'confirmed' || filters.status === 'awaiting_response'
      ? 'bookings'
      : 'history',
)
const sections: { key: Section; label: string; status: LoanStatus; empty: string }[] = [
  { key: 'active', label: 'Выдачи', status: 'active', empty: 'Текущих выдач нет' },
  { key: 'bookings', label: 'Брони', status: 'confirmed', empty: 'Броней в этом состоянии нет' },
  { key: 'history', label: 'История', status: 'returned', empty: 'История в этом состоянии пуста' },
]
const states = computed<{ value: LoanStatus; label: string }[]>(() =>
  section.value === 'history'
    ? [
        { value: 'returned', label: 'Возвращённые' },
        { value: 'cancelled', label: 'Отменённые' },
        { value: 'rejected', label: 'Отклонённые' },
      ]
    : [
        { value: 'confirmed', label: 'Подтверждённые' },
        { value: 'awaiting_response', label: 'Предложен оставшийся срок' },
      ],
)

function isFuture(issuedAt: string) {
  return now.value < Date.parse(`${issuedAt}T00:00:00+08:00`)
}
</script>

<template>
  <header class="page-heading friends-heading">
    <div>
      <h1>Брони и выдачи</h1>
      <p class="page-description">Подтверждённые договорённости, вещи в пользовании и история.</p>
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

  <div class="friends-sections" role="group" aria-label="Роль в договорённостях">
    <button
      type="button"
      :aria-pressed="filters.role === 'borrower'"
      :disabled="busy || refreshing"
      @click="selectRole('borrower')"
    >
      Я беру
    </button>
    <button
      type="button"
      :aria-pressed="filters.role === 'owner'"
      :disabled="busy || refreshing"
      @click="selectRole('owner')"
    >
      У меня берут
    </button>
  </div>
  <div class="loan-sections" role="group" aria-label="Брони, выдачи и история">
    <button
      v-for="tab in sections"
      :key="tab.key"
      class="button"
      :class="section === tab.key ? 'button-primary' : 'button-secondary'"
      type="button"
      :aria-pressed="section === tab.key"
      :disabled="busy || refreshing"
      @click="selectStatus(tab.status)"
    >
      {{ tab.label }}
    </button>
  </div>
  <div class="requests-toolbar">
    <div v-if="section !== 'active'" class="form-field">
      <label for="loan-state">Состояние</label>
      <select
        id="loan-state"
        class="text-input"
        :value="filters.status"
        :disabled="busy || refreshing"
        @change="selectStatus(($event.target as HTMLSelectElement).value as LoanStatus)"
      >
        <option v-for="state in states" :key="state.value" :value="state.value">
          {{ state.label }}
        </option>
      </select>
    </div>
  </div>

  <section :aria-busy="loading || refreshing" aria-labelledby="loans-title">
    <h2 id="loans-title" class="visually-hidden">
      {{ sections.find((tab) => tab.key === section)?.label }}
    </h2>
    <p class="requests-count" role="status">
      {{
        loading
          ? 'Загружаем договорённости…'
          : loadError
            ? 'Договорённости недоступны'
            : `Договорённостей: ${data?.total ?? 0}`
      }}
    </p>
    <div v-if="loadError" class="shelf-state" role="alert">
      <h3>Не удалось загрузить договорённости</h3>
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
          <article class="request-card" :aria-labelledby="`loan-${loan.id}-title`">
            <div class="request-details">
              <p class="request-number">
                Договорённость № {{ loan.id }} ·
                {{ loan.item.item_type === 'book' ? 'Книга' : 'Фильм' }}
              </p>
              <h3 :id="`loan-${loan.id}-title`">{{ loan.item.title }}</h3>
              <p>
                {{ filters.role === 'owner' ? 'Заёмщик' : 'Владелец' }}:
                {{ filters.role === 'owner' ? loan.borrower.full_name : loan.item.owner.full_name }}
              </p>
              <p>
                Период: {{ formatLoanDate(loan.issued_at) }} — {{ formatLoanDate(loan.due_at) }},
                включительно.
              </p>
              <p v-if="loan.returned_at">
                Фактический возврат: {{ formatLoanDate(loan.returned_at) }} по Иркутску.
              </p>
              <p v-if="loan.item.archived_at" class="field-hint">
                Вещь снята с полки. Договорённость и возможность подтвердить возврат сохраняются.
              </p>
            </div>
            <div class="request-decision">
              <p class="request-status">{{ loanStatusLabels[loan.status] }}</p>
              <p v-if="loan.status === 'active'" class="field-hint">
                {{
                  filters.role === 'owner'
                    ? 'Нажимайте «Вещь вернули» только после фактического возврата одного экземпляра. Можно подтвердить ранний возврат.'
                    : 'После фактического возврата владелец отметит, что вещь вернули.'
                }}
              </p>
              <p
                v-else-if="
                  loan.status === 'confirmed' &&
                  !loan.is_waiting_for_return &&
                  isFuture(loan.issued_at)
                "
                class="field-hint"
              >
                Будущая бронь. До начала периода заёмщик может её отменить.
              </p>
              <LoanTimingNotice :loan="loan" :role="filters.role" :now="now" />
              <div
                v-if="actions(loan).length"
                class="request-actions"
                role="group"
                :aria-label="`Действия с договорённостью № ${loan.id}`"
              >
                <button
                  v-for="action in actions(loan)"
                  :key="action"
                  class="button"
                  :class="
                    action === 'return' || action === 'accept-remaining'
                      ? 'button-primary'
                      : 'button-secondary'
                  "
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
        <h3>{{ sections.find((tab) => tab.key === section)?.empty }}</h3>
        <p>
          {{
            section === 'active'
              ? 'Выдача появится после начала подтверждённой брони, если экземпляр доступен.'
              : section === 'bookings'
                ? 'Подтверждённые владельцем запросы появляются здесь.'
                : 'Проверьте другие состояния в фильтре истории.'
          }}
        </p>
      </div>
      <nav v-if="data.pages > 1" class="shelf-pagination" aria-label="Страницы договорённостей">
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

<style scoped>
.loan-sections {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 28px;
}
</style>

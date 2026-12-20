<script setup lang="ts">
import { RouterLink } from 'vue-router'
import ItemCover from '@/components/ItemCover.vue'
import { useLoanRequest } from '@/composables/useLoanRequest'
import { formatLoanDate, formatLoanDeadline } from '@/lib/loan-dates'
import { loanStatusLabels } from '@/lib/loans'

const {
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
} = useLoanRequest()
</script>

<template>
  <header class="page-heading">
    <RouterLink class="breadcrumb breadcrumb-link" :to="backLocation">
      {{ item ? 'Назад к полке друга' : 'Друзья' }}
    </RouterLink>
    <h1>Запрос бронирования</h1>
    <p v-if="ownerName" class="page-description">Владелец: {{ ownerName }}</p>
  </header>

  <p v-if="loading" class="editor-notice" role="status">Загружаем вещь…</p>
  <div v-else-if="loadError" class="shelf-state" role="alert">
    <h2>Запрос недоступен</h2>
    <p>{{ loadError }}</p>
    <button class="button button-secondary" type="button" @click="load">Обновить данные</button>
  </div>
  <section v-else-if="item" class="loan-request" aria-labelledby="loan-item-title">
    <div class="loan-item">
      <ItemCover
        :item-id="item.id"
        :title="item.title"
        :token="auth.token ?? ''"
        @unauthorized="expireSession"
      />
      <h2 id="loan-item-title">{{ item.title }}</h2>
      <p class="field-hint">
        {{ item.item_type === 'book' ? 'Книга' : 'Фильм' }}
        <template v-if="item.year !== null"> · {{ item.year }}</template>
      </p>
      <p class="field-hint">
        Всего экземпляров: {{ item.total_quantity }}. Запрос — на один экземпляр.
      </p>
    </div>
    <div v-if="result" class="loan-result" role="status" aria-live="polite">
      <h2>{{ matched ? 'Найден запрос на эти даты' : 'Запрос отправлен' }}</h2>
      <p>Запрос № {{ result.id }}. {{ loanStatusLabels[result.status] }}.</p>
      <p>
        {{ formatLoanDate(result.issued_at) }} — {{ formatLoanDate(result.due_at) }}, включительно.
      </p>
      <p v-if="result.status === 'pending'">
        Экземпляр пока не зарезервирован. Решение принимает владелец.
      </p>
      <p v-if="result.response_deadline_at">
        Ответить нужно до {{ formatLoanDeadline(result.response_deadline_at) }} по Иркутску.
      </p>
      <p v-if="matched" class="field-hint">Повторно отправлять запрос на те же даты не нужно.</p>
      <RouterLink class="button button-primary" :to="backLocation">Вернуться к полке</RouterLink>
      <RouterLink
        class="button button-secondary loan-requests-link"
        :to="{ name: 'requests', query: { role: 'borrower', status: result.status } }"
        >Мои запросы</RouterLink
      >
    </div>
    <form
      v-else
      class="loan-form"
      novalidate
      :aria-busy="saving || checking"
      @submit.prevent="submit"
    >
      <h2>Период бронирования</h2>
      <p class="loan-rules" id="loan-rules">
        Все даты — по Иркутску (UTC+8). Начало — не раньше завтра; последний день включён. Можно
        выбрать один день.
      </p>
      <fieldset :disabled="locked" aria-describedby="loan-rules">
        <legend class="visually-hidden">Даты запроса</legend>
        <div class="form-field">
          <label for="loan-issued_at">Первый день</label>
          <input
            id="loan-issued_at"
            v-model="form.issued_at"
            class="text-input"
            name="issued_at"
            type="date"
            :min="minimum"
            max="9999-12-31"
            required
            :aria-invalid="Boolean(errors.issued_at) || undefined"
            :aria-describedby="errors.issued_at ? 'loan-start-error' : undefined"
          />
          <p v-if="errors.issued_at" id="loan-start-error" class="field-error" role="alert">
            {{ errors.issued_at }}
          </p>
        </div>
        <div class="form-field">
          <label for="loan-due_at">Последний день</label>
          <input
            id="loan-due_at"
            v-model="form.due_at"
            class="text-input"
            name="due_at"
            type="date"
            :min="form.issued_at > minimum ? form.issued_at : minimum"
            max="9999-12-31"
            required
            :aria-invalid="Boolean(errors.due_at) || undefined"
            :aria-describedby="errors.due_at ? 'loan-end-error' : undefined"
          />
          <p v-if="errors.due_at" id="loan-end-error" class="field-error" role="alert">
            {{ errors.due_at }}
          </p>
        </div>
      </fieldset>
      <p class="loan-rules">
        Запрос не резервирует экземпляр. Владелец сможет подтвердить его, если на весь период хватит
        экземпляров. На решение — до 24 часов, но не позже начала периода.
      </p>
      <p v-if="serverError" class="notice notice-error" role="alert">{{ serverError }}</p>
      <p v-if="checkMessage" class="notice" role="status">{{ checkMessage }}</p>
      <div class="editor-actions">
        <RouterLink class="button button-secondary" :to="backLocation">Назад к полке</RouterLink>
        <button
          v-if="uncertain"
          class="button button-primary"
          type="button"
          :disabled="checking"
          @click="checkSubmission"
        >
          {{ checking ? 'Проверяем…' : 'Проверить отправку' }}
        </button>
        <button v-else class="button button-primary" type="submit" :disabled="locked">
          {{ saving ? 'Отправляем…' : 'Отправить запрос' }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.loan-request {
  display: grid;
  grid-template-columns: minmax(180px, 280px) minmax(0, 560px);
  gap: 48px;
  margin-top: 36px;
  padding-top: 28px;
  border-top: 1px solid var(--line);
}
.loan-item {
  min-width: 0;
}
.loan-item h2 {
  margin-top: 20px;
  overflow-wrap: anywhere;
}
.loan-request h2 {
  font-size: 24px;
  line-height: 1.3;
}
.loan-rules,
.loan-result p {
  margin-top: 20px;
  font-size: 14px;
  line-height: 1.7;
}
.loan-rules {
  color: var(--muted);
}
.loan-form fieldset {
  margin: 24px 0;
  padding: 0;
  border: 0;
  min-width: 0;
}
.loan-form .form-field:first-of-type {
  margin-top: 0;
}
.loan-form .notice {
  margin-top: 24px;
}
.loan-result .button {
  margin-top: 28px;
}
.loan-requests-link {
  margin-left: 12px;
}
@media (max-width: 760px) {
  .loan-request {
    grid-template-columns: 1fr;
    gap: 32px;
  }
  .loan-item {
    max-width: 280px;
  }
}
</style>

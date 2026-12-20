<script setup lang="ts">
import { formatLoanDate, formatLoanDeadline } from '@/lib/loan-dates'
import { loanLifecycleNeedsRefresh } from '@/lib/loans'
import type { LoanEntry, LoanRole } from '@/types/loans'

defineProps<{ loan: LoanEntry; role: LoanRole; now: number }>()
</script>

<template>
  <div v-if="loanLifecycleNeedsRefresh(loan, now)" class="loan-timing-notice">
    <p class="loan-timing-title">Обновите состояние</p>
    <p>
      Данные о сроках могли устареть. Нажмите «Обновить данные»: актуальный статус определяет
      сервер.
    </p>
  </div>
  <div v-else-if="loan.is_overdue" class="loan-timing-notice loan-timing-overdue">
    <p class="loan-timing-title">Возврат просрочен</p>
    <p>
      Последний день был {{ formatLoanDate(loan.due_at) }}. Вещь остаётся в пользовании до отметки
      фактического возврата владельцем.
    </p>
  </div>
  <div v-else-if="loan.return_due_today" class="loan-timing-notice">
    <p class="loan-timing-title">Возврат сегодня</p>
    <p>
      {{
        role === 'owner'
          ? 'Сегодня последний день пользования по Иркутску. После фактического возврата нажмите «Вещь вернули».'
          : 'Сегодня последний день пользования по Иркутску. После возврата владелец отметит его в приложении.'
      }}
    </p>
  </div>
  <div v-else-if="loan.is_waiting_for_return" class="loan-timing-notice">
    <p class="loan-timing-title">Ожидает возврата экземпляра</p>
    <p>Период начался, но экземпляр задержан предыдущим заёмщиком. Пользование ещё не началось.</p>
    <p>
      {{
        role === 'borrower'
          ? 'Можно отменить ожидание. После освобождения экземпляров сервер предложит оставшийся срок с учётом очереди.'
          : 'Заёмщик может отменить ожидание. После освобождения экземпляра сервер предложит ему оставшийся срок с учётом очереди.'
      }}
    </p>
  </div>
  <div v-else-if="loan.status === 'awaiting_response'" class="loan-timing-notice">
    <p class="loan-timing-title">Доступен оставшийся срок</p>
    <p>
      Один экземпляр зарезервирован до ответа. Можно начать пользоваться сейчас — до
      {{ formatLoanDate(loan.due_at) }} включительно. Исходные даты не сдвигаются.
    </p>
    <p v-if="loan.response_deadline_at">
      Ответ заёмщика до {{ formatLoanDeadline(loan.response_deadline_at) }} по Иркутску.
    </p>
    <p>
      {{
        role === 'borrower'
          ? 'Согласитесь на оставшийся срок или откажитесь. Без ответа предложение будет отменено сервером.'
          : 'Решение принимает заёмщик. Без ответа предложение будет отменено сервером.'
      }}
    </p>
  </div>
</template>

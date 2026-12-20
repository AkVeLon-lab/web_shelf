<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { formatLoanDate, formatLoanDeadline } from '@/lib/loan-dates'
import { loanActionLabel } from '@/lib/loans'
import type { LoanAction, LoanEntry } from '@/types/loans'

const props = defineProps<{
  target: { loan: LoanEntry; action: LoanAction } | null
  busy: boolean
  disabled: boolean
  expired: boolean
}>()
const emit = defineEmits<{ close: []; confirm: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)

const titles: Record<LoanAction, string> = {
  confirm: 'Подтвердить бронь?',
  reject: 'Отклонить запрос?',
  cancel: 'Отменить запрос?',
  return: 'Подтвердить, что вещь вернули?',
  'accept-remaining': 'Взять на оставшийся срок?',
}
const labels: Record<LoanAction, string> = {
  confirm: 'Подтвердить бронь',
  reject: 'Отклонить запрос',
  cancel: 'Отменить запрос',
  return: 'Вещь вернули',
  'accept-remaining': 'Взять на оставшийся срок',
}

function syncDialog() {
  if (props.target) {
    if (!dialog.value?.open) dialog.value?.showModal()
  } else dialog.value?.close()
}
function close() {
  if (!props.busy) emit('close')
}
watch(() => props.target, syncDialog, { flush: 'post' })
onMounted(syncDialog)
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog
    ref="dialog"
    class="archive-dialog loan-action-dialog"
    aria-labelledby="loan-action-title"
    aria-describedby="loan-action-description"
    @cancel.prevent="close"
  >
    <form v-if="target" :aria-busy="busy" @submit.prevent="!disabled && emit('confirm')">
      <h2 id="loan-action-title">
        {{
          target.action === 'cancel'
            ? `${loanActionLabel(target.action, target.loan)}?`
            : titles[target.action]
        }}
      </h2>
      <p class="archive-item-title">{{ target.loan.item.title }}</p>
      <p class="loan-dialog-period">
        {{ formatLoanDate(target.loan.issued_at) }} — {{ formatLoanDate(target.loan.due_at) }},
        включительно.
      </p>
      <p id="loan-action-description" class="loan-dialog-description">
        <template v-if="target.action === 'confirm'">
          Заёмщик: {{ target.loan.borrower.full_name }}. Сервер проверит количество на весь период.
          При успехе один экземпляр будет зарезервирован.
        </template>
        <template v-else-if="target.action === 'reject'">
          Заёмщик: {{ target.loan.borrower.full_name }}. Запрос будет отклонён, экземпляр не
          резервируется.
        </template>
        <template v-else-if="target.action === 'return'">
          Заёмщик: {{ target.loan.borrower.full_name }}. Подтверждайте только фактический возврат
          одного экземпляра. Дату возврата определит сервер по Иркутску. Отменить эту отметку
          нельзя.
        </template>
        <template v-else-if="target.action === 'accept-remaining'">
          Владелец: {{ target.loan.item.owner.full_name }}. Пользование начнётся после согласия и
          продлится до {{ formatLoanDate(target.loan.due_at) }} включительно. Исходная дата
          окончания не переносится.
        </template>
        <template v-else-if="target.loan.status === 'awaiting_response'">
          Вы откажетесь от предложения оставшегося срока. Договорённость будет отменена, экземпляр
          освободится.
        </template>
        <template v-else-if="target.loan.is_waiting_for_return">
          Вы ещё не получили вещь из-за задержки. Ожидание и бронь будут отменены.
        </template>
        <template v-else>
          {{
            target.loan.status === 'confirmed'
              ? 'Подтверждённая бронь будет отменена, резерв освободится.'
              : 'Запрос будет отменён. Владелец больше не сможет его подтвердить.'
          }}
        </template>
      </p>
      <p
        v-if="target.loan.status === 'awaiting_response' && target.loan.response_deadline_at"
        class="loan-dialog-description"
      >
        Ответить нужно до {{ formatLoanDeadline(target.loan.response_deadline_at) }} по Иркутску.
      </p>
      <p v-if="expired" class="notice notice-error" role="alert">
        Действие больше недоступно. Закройте окно и обновите данные.
      </p>
      <div class="dialog-actions">
        <button class="button button-secondary" type="button" :disabled="busy" @click="close">
          Назад
        </button>
        <button class="button button-primary" type="submit" :disabled="disabled">
          {{
            busy
              ? 'Сохраняем…'
              : target.action === 'cancel'
                ? loanActionLabel(target.action, target.loan)
                : labels[target.action]
          }}
        </button>
      </div>
    </form>
  </dialog>
</template>

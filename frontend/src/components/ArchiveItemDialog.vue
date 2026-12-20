<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { archiveItem } from '@/api/items'
import { ApiError, getErrorMessage } from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import { useSessionExpiry } from '@/composables/useSessionExpiry'
import type { ShelfItem } from '@/types/items'

const props = defineProps<{ item: ShelfItem | null }>()
const emit = defineEmits<{ close: []; archived: [] }>()
const auth = useAuthStore()
const { expireSession } = useSessionExpiry()
const dialog = ref<HTMLDialogElement | null>(null)
const busy = ref(false)
const error = ref('')
let disposed = false

function syncDialog() {
  if (props.item) {
    error.value = ''
    if (!dialog.value?.open) dialog.value?.showModal()
  } else {
    dialog.value?.close()
  }
}

function cancel() {
  if (!busy.value) emit('close')
}

async function confirm() {
  if (busy.value || !props.item || !auth.token) return
  busy.value = true
  error.value = ''
  const token = auth.token
  try {
    await archiveItem(props.item.id, token)
    if (disposed || auth.token !== token) return
    emit('archived')
    emit('close')
  } catch (cause) {
    if (disposed || auth.token !== token) return
    if (cause instanceof ApiError && cause.status === 401) {
      await expireSession(token)
    } else {
      error.value =
        cause instanceof ApiError && (cause.status === 0 || cause.status >= 500)
          ? 'Не удалось подтвердить результат. Закройте окно и обновите полку перед повторной попыткой.'
          : getErrorMessage(cause)
    }
  } finally {
    if (!disposed) busy.value = false
  }
}

watch(() => props.item, syncDialog, { flush: 'post' })
onMounted(syncDialog)
onBeforeUnmount(() => {
  disposed = true
  dialog.value?.close()
})
</script>

<template>
  <dialog
    ref="dialog"
    class="archive-dialog"
    aria-labelledby="archive-title"
    aria-describedby="archive-description"
    @cancel.prevent="cancel"
  >
    <form :aria-busy="busy" @submit.prevent="confirm">
      <h2 id="archive-title">Снять вещь с полки?</h2>
      <p class="archive-item-title">{{ item?.title }}</p>
      <p id="archive-description">
        Новые бронирования станут недоступны, неподтверждённые запросы отменятся. Подтверждённые
        брони и история сохранятся.
      </p>
      <p v-if="error" class="notice notice-error" role="alert">{{ error }}</p>
      <div class="dialog-actions">
        <button class="button button-secondary" type="button" :disabled="busy" @click="cancel">
          Отмена
        </button>
        <button class="button button-primary" type="submit" :disabled="busy">
          {{ busy ? 'Снимаем…' : 'Снять с полки' }}
        </button>
      </div>
    </form>
  </dialog>
</template>

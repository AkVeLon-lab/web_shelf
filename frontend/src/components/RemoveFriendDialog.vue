<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { FriendshipPerson } from '@/types/friendships'

const props = defineProps<{
  person: FriendshipPerson | null
  busy: boolean
  disabled: boolean
  error: string
}>()
const emit = defineEmits<{ close: []; confirm: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)

function syncDialog() {
  if (props.person) {
    if (!dialog.value?.open) dialog.value?.showModal()
  } else dialog.value?.close()
}

function cancel() {
  if (!props.busy) emit('close')
}

watch(() => props.person, syncDialog, { flush: 'post' })
onMounted(syncDialog)
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog
    ref="dialog"
    class="friend-remove-dialog"
    aria-labelledby="remove-friend-title"
    aria-describedby="remove-friend-description"
    @cancel.prevent="cancel"
  >
    <form :aria-busy="busy" @submit.prevent="!disabled && $emit('confirm')">
      <h2 id="remove-friend-title">Удалить из друзей?</h2>
      <p class="friend-remove-name">{{ person?.user.full_name }}</p>
      <p id="remove-friend-description">
        Доступ к полкам друг друга закроется. Существующие договорённости и обязательства возврата
        сохранятся.
      </p>
      <p v-if="error" class="notice notice-error" role="alert">{{ error }}</p>
      <div class="dialog-actions">
        <button class="button button-secondary" type="button" :disabled="busy" @click="cancel">
          {{ error ? 'Закрыть' : 'Отмена' }}
        </button>
        <button class="button button-primary" type="submit" :disabled="disabled">
          {{ busy ? 'Удаляем…' : 'Удалить из друзей' }}
        </button>
      </div>
    </form>
  </dialog>
</template>

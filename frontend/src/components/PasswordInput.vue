<script setup lang="ts">
import { ref } from 'vue'

defineProps<{
  id: string
  autocomplete: 'current-password' | 'new-password'
  invalid?: boolean
  describedBy?: string
}>()

const model = defineModel<string>({ required: true })
const visible = ref(false)
</script>

<template>
  <div class="password-control" :class="{ 'is-invalid': invalid }">
    <input
      :id="id"
      v-model="model"
      :name="id"
      :type="visible ? 'text' : 'password'"
      :autocomplete="autocomplete"
      :aria-invalid="invalid || undefined"
      :aria-describedby="describedBy"
      autocapitalize="off"
      :spellcheck="false"
      required
    />
    <button
      class="password-toggle"
      type="button"
      :aria-controls="id"
      :aria-pressed="visible"
      :aria-label="visible ? 'Скрыть пароль' : 'Показать пароль'"
      @click="visible = !visible"
    >
      {{ visible ? 'Скрыть' : 'Показать' }}
    </button>
  </div>
</template>

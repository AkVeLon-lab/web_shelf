<script setup lang="ts">
import { ref } from 'vue'
import { RouterView, useRouter } from 'vue-router'

const ready = ref(false)
const failed = ref(false)

useRouter()
  .isReady()
  .then(() => {
    ready.value = true
  })
  .catch(() => {
    failed.value = true
  })

function reload() {
  window.location.reload()
}
</script>

<template>
  <RouterView v-if="ready" />
  <main v-else class="bootstrap-screen">
    <img src="/polka.svg" width="40" height="40" alt="Полка" />
    <template v-if="failed">
      <p role="alert">Не удалось открыть приложение.</p>
      <button class="button button-primary" type="button" @click="reload">Обновить страницу</button>
    </template>
    <p v-else role="status">Загрузка…</p>
  </main>
</template>

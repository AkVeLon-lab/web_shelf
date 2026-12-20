<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { getItemCover } from '@/api/items'
import { ApiError } from '@/api/http'

const props = defineProps<{ itemId: number; title: string; token: string }>()
const emit = defineEmits<{ unauthorized: [token: string] }>()
const imageUrl = ref('')
const loading = ref(true)
const failed = ref(false)
let controller: AbortController | null = null
let requestId = 0

function releaseImage() {
  if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
  imageUrl.value = ''
}

async function loadCover() {
  const currentRequest = ++requestId
  controller?.abort()
  const request = new AbortController()
  controller = request
  const requestToken = props.token
  releaseImage()
  failed.value = false
  loading.value = Boolean(requestToken)

  if (!requestToken) return

  try {
    const blob = await getItemCover(props.itemId, requestToken, request.signal)
    if (request.signal.aborted || currentRequest !== requestId) return
    imageUrl.value = URL.createObjectURL(blob)
  } catch (cause) {
    if (request.signal.aborted || currentRequest !== requestId) return
    failed.value = true
    if (cause instanceof ApiError && cause.status === 401) emit('unauthorized', requestToken)
  } finally {
    if (currentRequest === requestId) loading.value = false
  }
}

function imageFailed() {
  releaseImage()
  failed.value = true
}

watch(
  () => [props.itemId, props.token],
  () => void loadCover(),
  { immediate: true },
)
onBeforeUnmount(() => {
  requestId++
  controller?.abort()
  releaseImage()
})
</script>

<template>
  <div class="item-cover" :aria-busy="loading">
    <img
      v-if="imageUrl"
      :src="imageUrl"
      :alt="`Обложка: ${title}`"
      decoding="async"
      @error="imageFailed"
    />
    <p v-else-if="loading" class="cover-message">Загрузка обложки…</p>
    <div v-else-if="failed" class="cover-fallback">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" stroke="currentColor" stroke-width="1.5" />
        <path d="m3 17 5-5 5 5 3-3 5 5M15 8h2" stroke="currentColor" stroke-width="1.5" />
      </svg>
      <p>Обложка не загрузилась</p>
      <button class="text-button" type="button" @click="loadCover">Повторить</button>
    </div>
  </div>
</template>

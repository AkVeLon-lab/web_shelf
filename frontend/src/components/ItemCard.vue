<script setup lang="ts">
import ItemCover from './ItemCover.vue'
import { RouterLink, useRoute } from 'vue-router'
import type { ShelfItem } from '@/types/items'

defineProps<{ item: ShelfItem; categoryName?: string; token: string; friendShelf?: boolean }>()
const emit = defineEmits<{ unauthorized: [token: string]; archive: [item: ShelfItem] }>()
const route = useRoute()
</script>

<template>
  <article class="item-card" :aria-labelledby="`item-${item.id}-title`">
    <ItemCover
      :item-id="item.id"
      :title="item.title"
      :token="token"
      @unauthorized="emit('unauthorized', $event)"
    />
    <div class="item-card-content">
      <h3 :id="`item-${item.id}-title`">{{ item.title }}</h3>
      <p v-if="categoryName || item.year !== null" class="item-description">
        <span v-if="categoryName">{{ categoryName }}</span>
        <span v-if="categoryName && item.year !== null" aria-hidden="true"> · </span>
        <span v-if="item.year !== null">{{ item.year }}</span>
      </p>
    </div>
    <p class="item-quantity">
      Всего экземпляров: <span>{{ item.total_quantity }}</span>
    </p>
    <div v-if="friendShelf" class="item-card-actions">
      <RouterLink
        class="button button-secondary"
        :to="{ name: 'loan-create', params: { id: item.id }, query: route.query }"
        >Запросить бронь</RouterLink
      >
    </div>
    <div v-else class="item-card-actions">
      <RouterLink :to="{ name: 'item-edit', params: { id: item.id }, query: route.query }"
        >Изменить</RouterLink
      >
      <button class="text-button" type="button" @click="emit('archive', item)">
        Снять с полки
      </button>
    </div>
  </article>
</template>

<script setup lang="ts">
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import BrandLogo from '@/components/BrandLogo.vue'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

async function logout() {
  auth.logout()
  await router.replace({ name: 'login' })
}
</script>

<template>
  <a class="skip-link" href="#main-content">Перейти к содержимому</a>
  <div class="app-layout">
    <aside class="app-sidebar">
      <BrandLogo />
      <nav class="app-nav" aria-label="Основная навигация">
        <RouterLink :to="{ name: 'shelf' }">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1m0-15c3-2 6-2 9-1v15c-3-1-6-1-9 1m0-15v15"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linejoin="round"
            />
          </svg>
          Моя полка
        </RouterLink>
        <RouterLink
          :to="{ name: 'friends' }"
          :class="{
            'router-link-active': route.name === 'friend-shelf' || route.name === 'loan-create',
          }"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87M15 3.13a4 4 0 0 1 0 7.75"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
            <circle cx="9" cy="7" r="4" stroke="currentColor" stroke-width="1.5" />
          </svg>
          Друзья
        </RouterLink>
        <RouterLink :to="{ name: 'requests' }">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="4"
              y="3"
              width="16"
              height="18"
              rx="1"
              stroke="currentColor"
              stroke-width="1.5"
            />
            <path d="M8 8h8M8 12h8M8 16h4" stroke="currentColor" stroke-width="1.5" />
          </svg>
          Запросы
        </RouterLink>
        <RouterLink :to="{ name: 'loans' }">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="3"
              y="5"
              width="18"
              height="16"
              rx="1"
              stroke="currentColor"
              stroke-width="1.5"
            />
            <path
              d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          Брони и выдачи
        </RouterLink>
      </nav>
      <div class="sidebar-account">
        <p class="sidebar-name">{{ auth.user?.full_name }}</p>
        <p class="sidebar-email">{{ auth.user?.email }}</p>
        <button class="text-button" type="button" @click="logout">Выйти</button>
      </div>
    </aside>
    <main id="main-content" class="app-main" tabindex="-1">
      <RouterView v-slot="{ Component, route }">
        <component
          :is="Component"
          :key="`${String(route.name)}:${String(route.params.id ?? '')}`"
        />
      </RouterView>
    </main>
  </div>
</template>

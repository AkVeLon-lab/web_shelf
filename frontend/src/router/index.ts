import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { guestOnly: true, title: 'Вход' },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/views/RegisterView.vue'),
      meta: { guestOnly: true, title: 'Регистрация' },
    },
    {
      path: '/',
      component: () => import('@/layouts/AppLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        { path: '', redirect: { name: 'shelf' } },
        {
          path: 'shelf',
          name: 'shelf',
          component: () => import('@/views/ShelfView.vue'),
          meta: { title: 'Моя полка' },
        },
        {
          path: 'friends',
          name: 'friends',
          component: () => import('@/views/FriendsView.vue'),
          meta: { title: 'Друзья' },
        },
        {
          path: 'loans',
          name: 'loans',
          component: () => import('@/views/LoansView.vue'),
          meta: { title: 'Брони и выдачи' },
        },
        {
          path: 'requests',
          name: 'requests',
          component: () => import('@/views/RequestsView.vue'),
          meta: { title: 'Запросы' },
        },
        {
          path: 'friends/:id(\\d+)',
          name: 'friend-shelf',
          component: () => import('@/views/ShelfView.vue'),
          meta: { title: 'Полка друга' },
        },
        {
          path: 'items/:id(\\d+)/request',
          name: 'loan-create',
          component: () => import('@/views/LoanRequestView.vue'),
          meta: { title: 'Запрос бронирования' },
        },
        {
          path: 'items/new',
          name: 'item-create',
          component: () => import('@/views/ItemEditorView.vue'),
          meta: { title: 'Добавление вещи' },
        },
        {
          path: 'items/:id(\\d+)/edit',
          name: 'item-edit',
          component: () => import('@/views/ItemEditorView.vue'),
          meta: { title: 'Редактирование вещи' },
        },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: { name: 'shelf' } },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  // Хранилище создаётся после app.use(pinia), а не при импорте модуля.
  const auth = useAuthStore()
  const hadSession = auth.hasSession
  const showingConnectionError = to.meta.guestOnly && to.query.connection === '1'

  if (hadSession && !auth.user && !showingConnectionError) {
    try {
      await auth.restoreSession()
    } catch {
      return { name: 'login', query: { connection: '1' } }
    }
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: hadSession ? { expired: '1' } : {} }
  }

  if (to.meta.guestOnly && auth.isAuthenticated) {
    return { name: 'shelf' }
  }
})

router.afterEach((to, _from, failure) => {
  if (!failure) {
    document.title = typeof to.meta.title === 'string' ? `${to.meta.title} — Полка` : 'Полка'
  }
})

export default router

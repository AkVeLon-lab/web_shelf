<script setup lang="ts">
import { useRoute } from 'vue-router'
import AuthLayout from '@/layouts/AuthLayout.vue'
import AuthForm from '@/components/AuthForm.vue'

const route = useRoute()
</script>

<template>
  <AuthLayout>
    <header class="auth-heading">
      <h1>Войти в «Полку»</h1>
      <p>Продолжите с вашей коллекцией.</p>
    </header>
    <p v-if="route.query.connection === '1'" class="notice notice-error" role="alert">
      Не удалось проверить сеанс. Убедитесь, что сервер доступен, и попробуйте войти снова.
    </p>
    <p v-else-if="route.query.expired === '1'" class="notice" role="status">
      Сеанс завершён. Войдите ещё раз.
    </p>
    <p v-else-if="route.query.registered === '1'" class="notice" role="status">
      Аккаунт создан. Теперь войдите с вашим email и паролем.
    </p>
    <AuthForm mode="login" />
  </AuthLayout>
</template>

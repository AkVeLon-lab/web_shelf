<script setup lang="ts">
import AuthLayout from '@/layouts/AuthLayout.vue'
import AuthForm from '@/components/AuthForm.vue'
</script>

<template>
  <AuthLayout>
    <header class="auth-heading">
      <h1>Создать аккаунт</h1>
      <p>Начните собирать свою полку.</p>
    </header>
    <AuthForm mode="register" />
  </AuthLayout>
</template>

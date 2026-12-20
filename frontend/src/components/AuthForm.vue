<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import PasswordInput from './PasswordInput.vue'
import { getErrorMessage } from '@/api/http'
import { validateAuthForm } from '@/lib/auth-validation'
import type { AuthField, AuthFormValues, AuthMode } from '@/lib/auth-validation'
import { useAuthStore } from '@/stores/auth'

const props = defineProps<{ mode: AuthMode }>()
const auth = useAuthStore()
const router = useRouter()
const isRegister = computed(() => props.mode === 'register')
const busy = ref(false)
const submitted = ref(false)
const serverError = ref('')
const form = reactive<AuthFormValues>({
  full_name: '',
  email: '',
  password: '',
  password_confirmation: '',
})
const errors = computed(() => (submitted.value ? validateAuthForm(props.mode, form) : {}))

watch(form, () => {
  serverError.value = ''
})

async function submit() {
  if (busy.value) {
    return
  }

  submitted.value = true
  serverError.value = ''
  const firstError = Object.keys(errors.value)[0] as AuthField | undefined

  if (firstError) {
    await nextTick()
    document.getElementById(firstError)?.focus()
    return
  }

  busy.value = true

  try {
    const credentials = { email: form.email.trim(), password: form.password }

    if (isRegister.value) {
      await auth.register({ ...credentials, full_name: form.full_name.trim() })
      submitted.value = false
      form.password = ''
      form.password_confirmation = ''
      await router.replace({ name: 'login', query: { registered: '1' } })
    } else {
      await auth.login(credentials)
      submitted.value = false
      form.password = ''
      await router.replace({ name: 'shelf' })
    }
  } catch (error) {
    serverError.value = getErrorMessage(error)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="auth-form" novalidate :aria-busy="busy" @submit.prevent="submit">
    <p v-if="serverError" class="notice notice-error" role="alert">{{ serverError }}</p>

    <fieldset :disabled="busy">
      <div v-if="isRegister" class="form-field">
        <label for="full_name">Имя и фамилия</label>
        <input
          id="full_name"
          v-model="form.full_name"
          class="text-input"
          name="full_name"
          type="text"
          autocomplete="name"
          maxlength="100"
          :aria-invalid="Boolean(errors.full_name) || undefined"
          :aria-describedby="errors.full_name ? 'full_name-error' : undefined"
          required
        />
        <p v-if="errors.full_name" id="full_name-error" class="field-error">
          {{ errors.full_name }}
        </p>
      </div>

      <div class="form-field">
        <label for="email">Email</label>
        <input
          id="email"
          v-model="form.email"
          class="text-input"
          name="email"
          type="email"
          autocomplete="username"
          inputmode="email"
          autocapitalize="off"
          :spellcheck="false"
          maxlength="150"
          :aria-invalid="Boolean(errors.email) || undefined"
          :aria-describedby="errors.email ? 'email-error' : undefined"
          required
        />
        <p v-if="errors.email" id="email-error" class="field-error">{{ errors.email }}</p>
      </div>

      <div class="form-field">
        <label for="password">Пароль</label>
        <PasswordInput
          id="password"
          v-model="form.password"
          :autocomplete="isRegister ? 'new-password' : 'current-password'"
          :invalid="Boolean(errors.password)"
          :described-by="
            errors.password ? 'password-error' : isRegister ? 'password-hint' : undefined
          "
        />
        <p v-if="errors.password" id="password-error" class="field-error">
          {{ errors.password }}
        </p>
        <p v-else-if="isRegister" id="password-hint" class="field-hint">
          От 8 до 72 символов, не более 72 байт UTF-8.
        </p>
      </div>

      <div v-if="isRegister" class="form-field">
        <label for="password_confirmation">Повторите пароль</label>
        <PasswordInput
          id="password_confirmation"
          v-model="form.password_confirmation"
          autocomplete="new-password"
          :invalid="Boolean(errors.password_confirmation)"
          :described-by="errors.password_confirmation ? 'password_confirmation-error' : undefined"
        />
        <p v-if="errors.password_confirmation" id="password_confirmation-error" class="field-error">
          {{ errors.password_confirmation }}
        </p>
      </div>

      <button class="button button-primary auth-submit" type="submit">
        {{
          busy
            ? isRegister
              ? 'Создаём аккаунт…'
              : 'Входим…'
            : isRegister
              ? 'Создать аккаунт'
              : 'Войти'
        }}
      </button>
    </fieldset>

    <p class="auth-switch">
      {{ isRegister ? 'Уже есть аккаунт?' : 'Ещё нет аккаунта?' }}
      <RouterLink v-if="!busy" :to="{ name: isRegister ? 'login' : 'register' }">
        {{ isRegister ? 'Войти' : 'Зарегистрироваться' }}
      </RouterLink>
      <span v-else>{{ isRegister ? 'Войти' : 'Зарегистрироваться' }}</span>
    </p>
  </form>
</template>

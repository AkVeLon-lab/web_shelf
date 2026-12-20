import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getProfile, loginUser, registerUser } from '@/api/auth'
import { ApiError } from '@/api/http'
import { readSessionToken, saveSessionToken } from '@/lib/session'
import type { LoginCredentials, RegisterCredentials, UserProfile } from '@/types/auth'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(readSessionToken())
  const user = ref<UserProfile | null>(null)
  const hasSession = computed(() => Boolean(token.value))
  const isAuthenticated = computed(() => hasSession.value && user.value !== null)
  let restoreRequest: Promise<boolean> | null = null

  function logout() {
    token.value = null
    user.value = null
    saveSessionToken(null)
  }

  async function login(credentials: LoginCredentials) {
    const nextToken = await loginUser(credentials)
    const profile = await getProfile(nextToken)

    // Вход считается завершённым только после проверки профиля сервером.
    token.value = nextToken
    user.value = profile
    saveSessionToken(nextToken)
  }

  async function register(credentials: RegisterCredentials) {
    await registerUser(credentials)
  }

  async function restoreSession(): Promise<boolean> {
    if (!token.value) {
      return false
    }

    if (user.value) {
      return true
    }

    if (restoreRequest) {
      return restoreRequest
    }

    const currentToken = token.value

    restoreRequest = (async () => {
      try {
        const profile = await getProfile(currentToken)

        if (token.value !== currentToken) {
          return false
        }

        user.value = profile
        return true
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 404)) {
          if (token.value === currentToken) {
            logout()
          }
          return false
        }

        // Сбой сети не равен завершению сеанса: сохранённый токен не удаляем.
        throw error
      } finally {
        restoreRequest = null
      }
    })()

    return restoreRequest
  }

  return { token, user, hasSession, isAuthenticated, login, register, restoreSession, logout }
})

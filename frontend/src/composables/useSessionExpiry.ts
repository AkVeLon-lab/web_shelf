import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

export function useSessionExpiry() {
  const auth = useAuthStore()
  const router = useRouter()

  async function expireSession(requestToken: string) {
    if (auth.token !== requestToken) return
    auth.logout()
    await router.replace({ name: 'login', query: { expired: '1' } })
  }

  return { expireSession }
}

const TOKEN_KEY = 'polka.access-token'

export function readSessionToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY)
  } catch {
    // Если браузер запретил хранилище, вход остаётся в памяти до обновления.
    return null
  }
}

export function saveSessionToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token)
    } else {
      sessionStorage.removeItem(TOKEN_KEY)
    }
  } catch {
    // Недоступное хранилище не должно блокировать вход или выход.
  }
}

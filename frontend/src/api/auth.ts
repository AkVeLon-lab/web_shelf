import { ApiError, apiRequest } from './http'
import type {
  LoginCredentials,
  LoginResponse,
  RegisterCredentials,
  UserProfile,
} from '@/types/auth'

export function registerUser(credentials: RegisterCredentials) {
  return apiRequest<UserProfile>('/auth/register', {
    method: 'POST',
    body: credentials,
  })
}

export async function loginUser(credentials: LoginCredentials): Promise<string> {
  const data = await apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: credentials,
  })

  if (typeof data.access_token !== 'string' || !data.access_token) {
    throw new ApiError('Сервер не вернул токен входа. Попробуйте ещё раз.', 502)
  }

  return data.access_token
}

export async function getProfile(token: string): Promise<UserProfile> {
  const data = await apiRequest<UserProfile>('/auth/profile', { token })

  if (
    !Number.isSafeInteger(data.id) ||
    data.id <= 0 ||
    typeof data.full_name !== 'string' ||
    typeof data.email !== 'string'
  ) {
    throw new ApiError('Не удалось получить данные профиля. Попробуйте ещё раз.', 502)
  }

  // Не переносим в состояние лишние поля ответа сервера.
  return { id: data.id, full_name: data.full_name, email: data.email }
}

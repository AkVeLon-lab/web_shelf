export type AuthMode = 'login' | 'register'
export type AuthField = 'full_name' | 'email' | 'password' | 'password_confirmation'
export type AuthErrors = Partial<Record<AuthField, string>>

export interface AuthFormValues {
  full_name: string
  email: string
  password: string
  password_confirmation: string
}

export function validateAuthForm(mode: AuthMode, values: AuthFormValues): AuthErrors {
  const errors: AuthErrors = {}
  const name = values.full_name.trim()
  const email = values.email.trim()
  const passwordLength = Array.from(values.password).length

  if (mode === 'register') {
    if (!name) {
      errors.full_name = 'Введите имя и фамилию.'
    } else if (Array.from(name).length > 100) {
      errors.full_name = 'Имя и фамилия должны занимать не больше 100 символов.'
    }
  }

  if (!email) {
    errors.email = 'Введите email.'
  } else if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Введите корректный email, например name@example.com.'
  }

  if (!values.password) {
    errors.password = 'Введите пароль.'
  } else if (passwordLength < 8 || passwordLength > 72) {
    errors.password = 'Пароль должен содержать от 8 до 72 символов.'
  } else if (new TextEncoder().encode(values.password).byteLength > 72) {
    errors.password =
      'Пароль превышает 72 байта. Сократите его, особенно если используете кириллицу.'
  }

  if (mode === 'register') {
    if (!values.password_confirmation) {
      errors.password_confirmation = 'Повторите пароль.'
    } else if (values.password_confirmation !== values.password) {
      errors.password_confirmation = 'Пароли не совпадают.'
    }
  }

  return errors
}

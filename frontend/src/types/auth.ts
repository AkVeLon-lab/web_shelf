export interface UserProfile {
  id: number
  full_name: string
  email: string
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterCredentials extends LoginCredentials {
  full_name: string
}

export interface LoginResponse {
  access_token: string
}

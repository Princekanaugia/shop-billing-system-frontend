import { apiClient } from './client'
import type { LoginResponse, AuthTokens } from '../types'

export async function login(email: string, password: string): Promise<LoginResponse> {
  const res = await apiClient.post('/auth/login', { email, password })
  return res.data
}

export async function register(data: {
  shop_name: string
  owner_name: string
  email: string
  password: string
}): Promise<LoginResponse> {
  const res = await apiClient.post('/auth/register', data)
  return res.data
}

export async function refresh(): Promise<AuthTokens> {
  const res = await apiClient.post('/auth/refresh')
  return res.data
}

export async function logout(): Promise<void> {
  await apiClient.post('/auth/logout')
}

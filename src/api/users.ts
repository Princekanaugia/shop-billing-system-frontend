import { apiClient } from './client'
import type { User, PaginatedResponse } from '../types'
import type { UserInviteFormData } from '../lib/schemas/invoices'

export async function getUsers(params?: { page?: number; limit?: number }): Promise<PaginatedResponse<User>> {
  const res = await apiClient.get('/users', { params })
  return res.data
}

export async function createUser(data: UserInviteFormData): Promise<User> {
  const res = await apiClient.post('/users', data)
  return res.data
}

export async function updateUser(
  id: string,
  data: { role?: User['role']; is_active?: boolean }
): Promise<User> {
  const res = await apiClient.patch(`/users/${id}`, data)
  return res.data
}

export async function deactivateUser(id: string): Promise<User> {
  return updateUser(id, { is_active: false })
}

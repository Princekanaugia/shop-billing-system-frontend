import { apiClient } from './client'
import type { Customer, PaginatedResponse } from '../types'
import type { CustomerFormData } from '../lib/schemas/customers'

export async function getCustomers(params?: {
  page?: number
  limit?: number
  search?: string
}): Promise<PaginatedResponse<Customer>> {
  const res = await apiClient.get('/customers', { params })
  return res.data
}

export async function getCustomer(id: string): Promise<Customer & { invoices?: unknown[] }> {
  const res = await apiClient.get(`/customers/${id}`)
  return res.data
}

export async function createCustomer(data: CustomerFormData): Promise<Customer> {
  const res = await apiClient.post('/customers', data)
  return res.data
}

export async function updateCustomer(id: string, data: Partial<CustomerFormData>): Promise<Customer> {
  const res = await apiClient.patch(`/customers/${id}`, data)
  return res.data
}

import { apiClient } from './client'
import type { Supplier, PurchaseOrder, PaginatedResponse } from '../types'
import type { SupplierFormData, PurchaseOrderFormData } from '../lib/schemas/invoices'

export async function getSuppliers(params?: {
  page?: number
  limit?: number
  search?: string
}): Promise<PaginatedResponse<Supplier>> {
  const res = await apiClient.get('/suppliers', { params })
  return res.data
}

export async function createSupplier(data: SupplierFormData): Promise<Supplier> {
  const res = await apiClient.post('/suppliers', data)
  return res.data
}

export async function updateSupplier(id: string, data: Partial<SupplierFormData>): Promise<Supplier> {
  const res = await apiClient.patch(`/suppliers/${id}`, data)
  return res.data
}

export async function getPurchaseOrders(params?: {
  page?: number
  limit?: number
  status?: string
}): Promise<PaginatedResponse<PurchaseOrder>> {
  const res = await apiClient.get('/purchase-orders', { params })
  return res.data
}

export async function getPurchaseOrder(id: string): Promise<PurchaseOrder> {
  const res = await apiClient.get(`/purchase-orders/${id}`)
  return res.data
}

export async function createPurchaseOrder(data: PurchaseOrderFormData): Promise<PurchaseOrder> {
  const res = await apiClient.post('/purchase-orders', data)
  return res.data
}

export async function receivePurchaseOrder(id: string): Promise<PurchaseOrder> {
  const res = await apiClient.post(`/purchase-orders/${id}/receive`)
  return res.data
}

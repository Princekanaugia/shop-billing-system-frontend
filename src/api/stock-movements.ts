import { apiClient } from './client'
import type { StockMovement, PaginatedResponse } from '../types'

export async function getStockMovements(params?: {
  page?: number
  limit?: number
  product_id?: string
  type?: string
  from?: string
  to?: string
}): Promise<PaginatedResponse<StockMovement>> {
  const res = await apiClient.get('/stock-movements', { params })
  return res.data
}

export async function createStockAdjustment(data: {
  product_id: string
  quantity: number
  reason: string
}): Promise<StockMovement> {
  const res = await apiClient.post('/stock-movements', {
    ...data,
    type: 'adjustment',
  })
  return res.data
}

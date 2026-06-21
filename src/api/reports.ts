import { apiClient } from './client'
import type { SalesSummary, TopProduct, ProfitMargin, DailySales, LowStockProduct } from '../types'

export async function getSalesSummary(from: string, to: string): Promise<SalesSummary> {
  const res = await apiClient.get('/reports/sales-summary', { params: { from, to } })
  return res.data
}

export async function getDailySales(from: string, to: string): Promise<DailySales[]> {
  const res = await apiClient.get('/reports/daily-sales', { params: { from, to } })
  return res.data
}

export async function getTopProducts(from: string, to: string): Promise<TopProduct[]> {
  const res = await apiClient.get('/reports/top-products', { params: { from, to } })
  return res.data
}

export async function getLowStock(): Promise<LowStockProduct[]> {
  const res = await apiClient.get('/reports/low-stock')
  return res.data
}

export async function getProfitMargin(from: string, to: string): Promise<ProfitMargin[]> {
  const res = await apiClient.get('/reports/profit-margin', { params: { from, to } })
  return res.data
}

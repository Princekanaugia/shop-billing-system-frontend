import { apiClient } from './client'
import type { Product, Category, PaginatedResponse } from '../types'
import type { ProductFormData } from '../lib/schemas/products'

export async function getProducts(params?: {
  page?: number
  limit?: number
  search?: string
  category_id?: string
  low_stock?: boolean
}): Promise<PaginatedResponse<Product>> {
  const res = await apiClient.get('/products', { params })
  return res.data
}

export async function getProduct(id: string): Promise<Product> {
  const res = await apiClient.get(`/products/${id}`)
  return res.data
}

export async function createProduct(data: ProductFormData): Promise<Product> {
  const res = await apiClient.post('/products', data)
  return res.data
}

export async function updateProduct(id: string, data: Partial<ProductFormData>): Promise<Product> {
  const res = await apiClient.patch(`/products/${id}`, data)
  return res.data
}

export async function deleteProduct(id: string): Promise<void> {
  await apiClient.delete(`/products/${id}`)
}

export async function getCategories(): Promise<Category[]> {
  const res = await apiClient.get('/categories')
  return res.data
}

export async function createCategory(name: string): Promise<Category> {
  const res = await apiClient.post('/categories', { name })
  return res.data
}

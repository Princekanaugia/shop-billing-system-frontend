import { apiClient } from './client'
import type { Invoice, CreditNote, Payment, PaginatedResponse, PaymentMethod } from '../types'

export interface CreateInvoicePayload {
  customer_id: string | null
  items: { product_id: string; quantity: number; unit_price: number }[]
  discount_total: number
  payment: { method: PaymentMethod; amount: number }
}

export async function createInvoice(
  data: CreateInvoicePayload,
  idempotencyKey: string
): Promise<Invoice> {
  const res = await apiClient.post('/invoices', data, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
  return res.data
}

export async function getInvoices(params?: {
  page?: number
  limit?: number
  status?: string
  payment_status?: string
  customer_id?: string
  from?: string
  to?: string
}): Promise<PaginatedResponse<Invoice>> {
  const res = await apiClient.get('/invoices', { params })
  return res.data
}

export async function getInvoice(id: string): Promise<Invoice> {
  const res = await apiClient.get(`/invoices/${id}`)
  return res.data
}

export async function voidInvoice(id: string): Promise<Invoice> {
  const res = await apiClient.post(`/invoices/${id}/void`)
  return res.data
}

export async function addPayment(
  id: string,
  data: { amount: number; method: PaymentMethod }
): Promise<Payment> {
  const res = await apiClient.post(`/invoices/${id}/payments`, data)
  return res.data
}

export async function createCreditNote(
  id: string,
  data: { reason: string; amount: number }
): Promise<CreditNote> {
  const res = await apiClient.post(`/invoices/${id}/credit-notes`, data)
  return res.data
}

export function getInvoicePdfUrl(id: string): string {
  return `/api/v1/invoices/${id}/pdf`
}

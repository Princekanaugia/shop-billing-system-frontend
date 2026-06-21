import { apiClient } from './client'
import type { AuditLog, PaginatedResponse } from '../types'

export async function getAuditLogs(params?: {
  page?: number
  limit?: number
  entity_type?: string
  from?: string
  to?: string
}): Promise<PaginatedResponse<AuditLog>> {
  const res = await apiClient.get('/audit-logs', { params })
  return res.data
}

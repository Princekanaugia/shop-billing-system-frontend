import { useState } from 'react'
import { format, subDays } from 'date-fns'
import { useQuery } from '@tanstack/react-query'
import { getAuditLogs } from '../api/audit-logs'
import { DataTable, type Column } from '../components/ui/DataTable'
import { DateRangePicker } from '../components/ui/DateRangePicker'
import { Select } from '../components/ui/Select'
import { formatDateTime } from '../lib/formatters'
import type { AuditLog } from '../types'

const ENTITY_TYPES = [
  { value: '', label: 'All entities' },
  { value: 'invoice', label: 'Invoice' },
  { value: 'product', label: 'Product' },
  { value: 'customer', label: 'Customer' },
  { value: 'user', label: 'User' },
  { value: 'purchase_order', label: 'Purchase Order' },
]

export function AuditLogPage() {
  const [page, setPage] = useState(1)
  const [entityType, setEntityType] = useState('')
  const [from, setFrom] = useState(format(subDays(new Date(), 6), 'yyyy-MM-dd'))
  const [to, setTo] = useState(format(new Date(), 'yyyy-MM-dd'))

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', page, entityType, from, to],
    queryFn: () =>
      getAuditLogs({ page, limit: 25, entity_type: entityType || undefined, from, to }),
  })

  const columns: Column<AuditLog>[] = [
    {
      key: 'time',
      header: 'Time',
      render: (log) => (
        <span className="text-xs text-gray-500 whitespace-nowrap">{formatDateTime(log.created_at)}</span>
      ),
    },
    {
      key: 'user',
      header: 'User',
      render: (log) => <span className="text-sm">{log.user?.name ?? log.user_id.slice(0, 8)}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      render: (log) => (
        <span className="font-mono text-xs rounded bg-gray-100 px-1.5 py-0.5 text-gray-700">
          {log.action}
        </span>
      ),
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (log) => (
        <span className="text-sm capitalize text-gray-600">
          {log.entity_type} <span className="font-mono text-xs text-gray-400">{log.entity_id.slice(0, 8)}…</span>
        </span>
      ),
    },
    {
      key: 'metadata',
      header: 'Details',
      render: (log) => (
        <span className="text-xs text-gray-400 truncate max-w-xs block">
          {Object.keys(log.metadata).length > 0 ? JSON.stringify(log.metadata).slice(0, 80) + '…' : '—'}
        </span>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold text-gray-900">Audit Log</h1>

      <div className="flex flex-wrap items-end gap-3">
        <DateRangePicker from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
        <Select
          options={ENTITY_TYPES}
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="w-44"
        />
      </div>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        keyExtractor={(log) => log.id}
        isLoading={isLoading}
        total={data?.meta.total}
        page={page}
        limit={25}
        onPageChange={setPage}
        emptyMessage="No audit log entries found."
      />
    </div>
  )
}

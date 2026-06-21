import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { format, subDays } from 'date-fns'
import { getSalesSummary, getTopProducts, getDailySales, getLowStock } from '../api/reports'
import { StatCard } from '../components/shared/StatCard'
import { DataTable, type Column } from '../components/ui/DataTable'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { formatCurrency } from '../lib/formatters'
import type { TopProduct, LowStockProduct } from '../types'
import { useNavigate } from 'react-router-dom'

type Range = '7d' | '30d'

export function DashboardPage() {
  const navigate = useNavigate()
  const [range, setRange] = useState<Range>('7d')

  const today = format(new Date(), 'yyyy-MM-dd')
  const from7 = format(subDays(new Date(), 6), 'yyyy-MM-dd')
  const from30 = format(subDays(new Date(), 29), 'yyyy-MM-dd')
  const from = range === '7d' ? from7 : from30

  const { data: summary, isLoading: loadingSummary } = useQuery({
    queryKey: ['sales-summary', from, today],
    queryFn: () => getSalesSummary(from, today),
  })

  const { data: dailySales = [], isLoading: loadingChart } = useQuery({
    queryKey: ['daily-sales', from, today],
    queryFn: () => getDailySales(from, today),
  })

  const { data: topProducts = [], isLoading: loadingTop } = useQuery({
    queryKey: ['top-products', from, today],
    queryFn: () => getTopProducts(from, today),
  })

  const { data: lowStock = [] } = useQuery({
    queryKey: ['low-stock'],
    queryFn: getLowStock,
  })

  const topCols: Column<TopProduct>[] = [
    { key: 'name', header: 'Product', render: (r) => <span className="font-medium">{r.product_name}</span> },
    { key: 'sku', header: 'SKU', render: (r) => <span className="text-gray-400">{r.sku}</span> },
    { key: 'qty', header: 'Qty Sold', render: (r) => <span className="tabular-nums">{r.total_quantity}</span> },
    {
      key: 'revenue',
      header: 'Revenue',
      render: (r) => <span className="tabular-nums font-semibold">{formatCurrency(r.total_revenue)}</span>,
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate('/billing')}>
            + New Invoice
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/products')}>
            + Add Product
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Sales"
          value={loadingSummary ? '—' : formatCurrency(summary?.total_sales ?? 0)}
          subtitle={range === '7d' ? 'Last 7 days' : 'Last 30 days'}
          icon={
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
        <StatCard
          title="Invoices"
          value={loadingSummary ? '—' : summary?.invoice_count ?? 0}
          subtitle="Finalized invoices"
          icon={
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          }
        />
        <StatCard
          title="Avg Order Value"
          value={loadingSummary ? '—' : formatCurrency(summary?.average_order_value ?? 0)}
          icon={
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
            </svg>
          }
        />
        <StatCard
          title="Low Stock"
          value={lowStock.length}
          subtitle="Products at/below reorder level"
          className={lowStock.length > 0 ? 'border-amber-300 bg-amber-50' : ''}
          icon={
            <svg
              className={`h-5 w-5 ${lowStock.length > 0 ? 'text-amber-600' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
          }
        />
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900">Sales Trend</h2>
          <div className="flex gap-1">
            {(['7d', '30d'] as Range[]).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`rounded-lg px-3 py-1 text-sm font-medium transition-colors ${
                  range === r
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-500 hover:bg-gray-100'
                }`}
              >
                {r === '7d' ? '7 days' : '30 days'}
              </button>
            ))}
          </div>
        </div>
        {loadingChart ? (
          <div className="flex h-48 items-center justify-center text-sm text-gray-400">Loading chart...</div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={dailySales} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: '#9ca3af' }}
                tickFormatter={(v) => format(new Date(v), 'dd MMM')}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#9ca3af' }}
                tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                formatter={(v: number) => [formatCurrency(v), 'Sales']}
                labelFormatter={(l) => format(new Date(l), 'dd MMM yyyy')}
              />
              <Line
                type="monotone"
                dataKey="total"
                stroke="#4f46e5"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 text-base font-semibold text-gray-900">Top 5 Products</h2>
          <DataTable
            columns={topCols}
            data={topProducts.slice(0, 5)}
            keyExtractor={(r) => r.product_id}
            isLoading={loadingTop}
            emptyMessage="No sales data yet."
          />
        </div>

        {lowStock.length > 0 && (
          <div>
            <h2 className="mb-3 text-base font-semibold text-amber-700">⚠ Low Stock Alerts</h2>
            <div className="rounded-xl border border-amber-200 bg-amber-50 overflow-hidden">
              <table className="min-w-full divide-y divide-amber-100">
                <thead>
                  <tr className="bg-amber-100">
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-amber-700">Product</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-amber-700">Stock</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-amber-700">Reorder At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100">
                  {lowStock.slice(0, 8).map((p: LowStockProduct) => (
                    <tr key={p.id} className="hover:bg-amber-100/50">
                      <td className="px-4 py-2.5 text-sm font-medium text-gray-800">{p.name}</td>
                      <td className="px-4 py-2.5 text-sm text-red-600 font-semibold tabular-nums">
                        {p.stock_qty} {p.unit}
                      </td>
                      <td className="px-4 py-2.5 text-sm text-gray-500 tabular-nums">
                        {p.reorder_level} {p.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

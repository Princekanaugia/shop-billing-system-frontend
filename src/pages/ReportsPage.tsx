import { useState } from 'react'
import { format, subDays } from 'date-fns'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { getSalesSummary, getTopProducts, getProfitMargin, getLowStock } from '../api/reports'
import { DateRangePicker } from '../components/ui/DateRangePicker'
import { StatCard } from '../components/shared/StatCard'
import { DataTable, type Column } from '../components/ui/DataTable'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { formatCurrency, formatNumber } from '../lib/formatters'
import type { TopProduct, ProfitMargin, LowStockProduct } from '../types'

type Tab = 'sales' | 'products' | 'margin' | 'low-stock'

export function ReportsPage() {
  const [tab, setTab] = useState<Tab>('sales')
  const [from, setFrom] = useState(format(subDays(new Date(), 29), 'yyyy-MM-dd'))
  const [to, setTo] = useState(format(new Date(), 'yyyy-MM-dd'))

  const { data: summary, isLoading: loadingSummary } = useQuery({
    queryKey: ['report-summary', from, to],
    queryFn: () => getSalesSummary(from, to),
    enabled: tab === 'sales',
  })

  const { data: topProducts = [], isLoading: loadingTop } = useQuery({
    queryKey: ['report-top-products', from, to],
    queryFn: () => getTopProducts(from, to),
    enabled: tab === 'products',
  })

  const { data: margins = [], isLoading: loadingMargin } = useQuery({
    queryKey: ['report-margin', from, to],
    queryFn: () => getProfitMargin(from, to),
    enabled: tab === 'margin',
  })

  const { data: lowStock = [], isLoading: loadingLow } = useQuery({
    queryKey: ['low-stock'],
    queryFn: getLowStock,
    enabled: tab === 'low-stock',
  })

  const topCols: Column<TopProduct>[] = [
    { key: 'name', header: 'Product', render: (r) => <span className="font-medium">{r.product_name}</span> },
    { key: 'sku', header: 'SKU', render: (r) => <span className="text-gray-400">{r.sku}</span> },
    { key: 'qty', header: 'Units Sold', render: (r) => <span className="tabular-nums">{formatNumber(r.total_quantity)}</span> },
    { key: 'rev', header: 'Revenue', render: (r) => <span className="tabular-nums font-semibold">{formatCurrency(r.total_revenue)}</span> },
  ]

  const marginCols: Column<ProfitMargin>[] = [
    { key: 'name', header: 'Product', render: (r) => <span className="font-medium">{r.product_name}</span> },
    { key: 'rev', header: 'Revenue', render: (r) => <span className="tabular-nums">{formatCurrency(r.revenue)}</span> },
    { key: 'cost', header: 'Cost', render: (r) => <span className="tabular-nums">{formatCurrency(r.cost)}</span> },
    { key: 'margin', header: 'Margin', render: (r) => <span className="tabular-nums font-semibold text-green-700">{formatCurrency(r.margin)}</span> },
    {
      key: 'pct',
      header: 'Margin %',
      render: (r) => (
        <span className={`tabular-nums font-medium ${r.margin_percent >= 20 ? 'text-green-600' : r.margin_percent < 10 ? 'text-red-600' : 'text-amber-600'}`}>
          {r.margin_percent.toFixed(1)}%
        </span>
      ),
    },
  ]

  const lowStockCols: Column<LowStockProduct>[] = [
    { key: 'name', header: 'Product', render: (r) => <span className="font-medium">{r.name}</span> },
    { key: 'sku', header: 'SKU', render: (r) => <span className="text-gray-400">{r.sku}</span> },
    {
      key: 'stock',
      header: 'Stock',
      render: (r) => (
        <span className={`tabular-nums font-semibold ${r.stock_qty <= 0 ? 'text-red-600' : 'text-amber-600'}`}>
          {r.stock_qty} {r.unit}
        </span>
      ),
    },
    { key: 'reorder', header: 'Reorder At', render: (r) => <span className="tabular-nums text-gray-500">{r.reorder_level} {r.unit}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge variant={r.stock_qty <= 0 ? 'void' : 'low-stock'}>
          {r.stock_qty <= 0 ? 'Out of stock' : 'Low stock'}
        </Badge>
      ),
    },
  ]

  const tabs: { key: Tab; label: string }[] = [
    { key: 'sales', label: 'Sales Summary' },
    { key: 'products', label: 'Top Products' },
    { key: 'margin', label: 'Profit Margin' },
    { key: 'low-stock', label: 'Low Stock' },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
        {tab !== 'low-stock' && (
          <DateRangePicker from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
        )}
      </div>

      <div className="flex gap-1 border-b border-gray-200">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
              tab === t.key
                ? 'border-primary-600 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'sales' && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              title="Total Sales"
              value={loadingSummary ? '—' : formatCurrency(summary?.total_sales ?? 0)}
            />
            <StatCard
              title="Invoices"
              value={loadingSummary ? '—' : summary?.invoice_count ?? 0}
            />
            <StatCard
              title="Avg Order"
              value={loadingSummary ? '—' : formatCurrency(summary?.average_order_value ?? 0)}
            />
            <StatCard
              title="GST Collected"
              value={loadingSummary ? '—' : formatCurrency(summary?.total_tax ?? 0)}
            />
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-sm font-semibold text-gray-700">Revenue by Product</h2>
            {loadingTop ? (
              <div className="h-48 flex items-center justify-center text-sm text-gray-400">Loading...</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={topProducts.slice(0, 10)} margin={{ top: 5, right: 10, bottom: 30, left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="product_name" tick={{ fontSize: 10 }} angle={-30} textAnchor="end" interval={0} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number) => [formatCurrency(v), 'Revenue']} />
                  <Bar dataKey="total_revenue" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <DataTable
            columns={topCols}
            data={topProducts}
            keyExtractor={(r) => r.product_id}
            isLoading={loadingTop}
            emptyMessage="No sales data."
          />
        </div>
      )}

      {tab === 'margin' && (
        <DataTable
          columns={marginCols}
          data={margins}
          keyExtractor={(r) => r.product_id}
          isLoading={loadingMargin}
          emptyMessage="No margin data."
        />
      )}

      {tab === 'low-stock' && (
        <DataTable
          columns={lowStockCols}
          data={lowStock}
          keyExtractor={(r) => r.id}
          isLoading={loadingLow}
          emptyMessage="All products are well-stocked."
        />
      )}
    </div>
  )
}

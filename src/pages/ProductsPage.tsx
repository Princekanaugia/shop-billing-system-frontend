import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getProducts, getCategories, createProduct, updateProduct, deleteProduct } from '../api/products'
import { createStockAdjustment } from '../api/stock-movements'
import { useAuth } from '../hooks/useAuth'
import { DataTable, type Column } from '../components/ui/DataTable'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { SidePanel } from '../components/ui/SidePanel'
import { Modal } from '../components/ui/Modal'
import { SearchInput } from '../components/ui/SearchInput'
import { Input } from '../components/ui/Input'
import { Select } from '../components/ui/Select'
import { formatCurrency } from '../lib/formatters'
import { toast } from '../store/toastStore'
import { extractErrorMessage } from '../api/client'
import { useDebounce } from '../hooks/useDebounce'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { productSchema, stockAdjustmentSchema, type ProductFormData, type StockAdjustmentFormData } from '../lib/schemas/products'
import type { Product } from '../types'

export function ProductsPage() {
  const qc = useQueryClient()
  const { hasRole } = useAuth()
  const canEdit = hasRole('owner', 'manager')

  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [editProduct, setEditProduct] = useState<Product | null>(null)
  const [adjustProduct, setAdjustProduct] = useState<Product | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null)
  const debouncedSearch = useDebounce(search, 300)

  const { data: productsData, isLoading } = useQuery({
    queryKey: ['products', debouncedSearch, categoryId, lowStockOnly, page],
    queryFn: () =>
      getProducts({
        page,
        limit: 20,
        search: debouncedSearch || undefined,
        category_id: categoryId || undefined,
        low_stock: lowStockOnly || undefined,
      }),
  })

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: getCategories,
  })

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<ProductFormData>({ resolver: zodResolver(productSchema) })

  const {
    register: regAdj,
    handleSubmit: handleAdjSubmit,
    reset: resetAdj,
    formState: { errors: adjErrors },
  } = useForm<StockAdjustmentFormData>({ resolver: zodResolver(stockAdjustmentSchema) })

  const saveMutation = useMutation({
    mutationFn: (data: ProductFormData) =>
      editProduct ? updateProduct(editProduct.id, data) : createProduct(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] })
      toast.success(editProduct ? 'Product updated' : 'Product created')
      setPanelOpen(false)
      reset()
      setEditProduct(null)
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteProduct(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] })
      toast.success('Product deactivated')
      setDeleteTarget(null)
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const adjustMutation = useMutation({
    mutationFn: (data: StockAdjustmentFormData) =>
      createStockAdjustment({ product_id: adjustProduct!.id, ...data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] })
      toast.success('Stock adjusted')
      setAdjustProduct(null)
      resetAdj()
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  function openCreate() {
    setEditProduct(null)
    reset({
      name: '', sku: '', price: 0, cost_price: 0, tax_rate: 18, unit: 'pcs', stock_qty: 0, reorder_level: 5,
    })
    setPanelOpen(true)
  }

  function openEdit(p: Product) {
    setEditProduct(p)
    reset({
      name: p.name,
      sku: p.sku,
      category_id: p.category_id ?? undefined,
      price: p.price,
      cost_price: p.cost_price,
      tax_rate: p.tax_rate,
      unit: p.unit,
      stock_qty: p.stock_qty,
      reorder_level: p.reorder_level,
    })
    setPanelOpen(true)
  }

  const categoryOptions = [
    { value: '', label: 'No category' },
    ...categories.map((c) => ({ value: c.id, label: c.name })),
  ]

  const columns: Column<Product>[] = [
    {
      key: 'name',
      header: 'Product',
      render: (p) => (
        <div>
          <p className="font-medium text-gray-900">{p.name}</p>
          <p className="text-xs text-gray-400">{p.sku}</p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (p) => <span className="text-gray-500">{p.category?.name ?? '—'}</span>,
    },
    {
      key: 'price',
      header: 'Price',
      render: (p) => <span className="tabular-nums font-medium">{formatCurrency(p.price)}</span>,
    },
    {
      key: 'stock',
      header: 'Stock',
      render: (p) => {
        const low = p.stock_qty <= p.reorder_level
        const out = p.stock_qty <= 0
        return (
          <span
            className={`tabular-nums font-medium ${
              out ? 'text-red-600' : low ? 'text-amber-600' : 'text-gray-700'
            }`}
          >
            {p.stock_qty} {p.unit}
            {low && !out && ' ⚠'}
            {out && ' (out)'}
          </span>
        )
      },
    },
    {
      key: 'tax',
      header: 'GST',
      render: (p) => <span className="text-gray-500">{p.tax_rate}%</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <Badge variant={p.is_active ? 'active' : 'inactive'}>{p.is_active ? 'Active' : 'Inactive'}</Badge>,
    },
    {
      key: 'actions',
      header: '',
      render: (p) => (
        <div className="flex items-center gap-2">
          {canEdit && (
            <>
              <button
                onClick={() => setAdjustProduct(p)}
                className="text-xs text-blue-600 hover:underline"
              >
                Adjust
              </button>
              <button
                onClick={() => openEdit(p)}
                className="text-xs text-primary-600 hover:underline"
              >
                Edit
              </button>
              <button
                onClick={() => setDeleteTarget(p)}
                className="text-xs text-red-500 hover:underline"
              >
                Deactivate
              </button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Products & Inventory</h1>
        {canEdit && (
          <Button onClick={openCreate}>+ Add Product</Button>
        )}
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onClear={() => setSearch('')}
          placeholder="Search by name or SKU..."
          className="w-64"
        />
        <Select
          options={[{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="w-48"
        />
        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
          <input
            type="checkbox"
            checked={lowStockOnly}
            onChange={(e) => setLowStockOnly(e.target.checked)}
            className="rounded border-gray-300 text-primary-600"
          />
          Low stock only
        </label>
      </div>

      <DataTable
        columns={columns}
        data={productsData?.data ?? []}
        keyExtractor={(p) => p.id}
        isLoading={isLoading}
        total={productsData?.meta.total}
        page={page}
        limit={20}
        onPageChange={setPage}
        emptyMessage="No products found."
      />

      {/* Add / Edit panel */}
      <SidePanel
        open={panelOpen}
        onClose={() => { setPanelOpen(false); setEditProduct(null) }}
        title={editProduct ? 'Edit Product' : 'Add Product'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPanelOpen(false)}>Cancel</Button>
            <Button type="submit" form="product-form" loading={saveMutation.isPending}>
              {editProduct ? 'Save Changes' : 'Create Product'}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSubmit((d) => saveMutation.mutate(d))} className="space-y-4">
          <Input label="Name" error={errors.name?.message} {...register('name')} />
          <Input label="SKU" error={errors.sku?.message} {...register('sku')} />
          <Controller
            name="category_id"
            control={control}
            render={({ field }) => (
              <Select
                label="Category"
                options={categoryOptions}
                value={field.value ?? ''}
                onChange={(e) => field.onChange(e.target.value || null)}
              />
            )}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Price (₹)" type="number" step="0.01" error={errors.price?.message} {...register('price', { valueAsNumber: true })} />
            <Input label="Cost Price (₹)" type="number" step="0.01" error={errors.cost_price?.message} {...register('cost_price', { valueAsNumber: true })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="GST Rate (%)" type="number" step="0.01" error={errors.tax_rate?.message} {...register('tax_rate', { valueAsNumber: true })} />
            <Input label="Unit" placeholder="pcs / kg / litre" error={errors.unit?.message} {...register('unit')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Stock Qty" type="number" step="0.01" error={errors.stock_qty?.message} {...register('stock_qty', { valueAsNumber: true })} />
            <Input label="Reorder Level" type="number" step="0.01" error={errors.reorder_level?.message} {...register('reorder_level', { valueAsNumber: true })} />
          </div>
        </form>
      </SidePanel>

      {/* Stock adjustment modal */}
      <Modal
        open={!!adjustProduct}
        onClose={() => { setAdjustProduct(null); resetAdj() }}
        title={`Adjust Stock: ${adjustProduct?.name}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjustProduct(null)}>Cancel</Button>
            <Button type="submit" form="adjust-form" loading={adjustMutation.isPending}>Apply Adjustment</Button>
          </>
        }
      >
        <p className="text-sm text-gray-500 mb-3">
          Current stock: <strong>{adjustProduct?.stock_qty} {adjustProduct?.unit}</strong>
        </p>
        <form id="adjust-form" onSubmit={handleAdjSubmit((d) => adjustMutation.mutate(d))} className="space-y-3">
          <Input
            label="Quantity (use negative to remove)"
            type="number"
            step="0.01"
            placeholder="e.g. -5 or +10"
            error={adjErrors.quantity?.message}
            {...regAdj('quantity', { valueAsNumber: true })}
          />
          <Input
            label="Reason"
            placeholder="Damaged, recount, return..."
            error={adjErrors.reason?.message}
            {...regAdj('reason')}
          />
        </form>
      </Modal>

      {/* Deactivate confirm */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Deactivate Product?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)} loading={deleteMutation.isPending}>
              Deactivate
            </Button>
          </>
        }
      >
        <p className="text-sm text-gray-600">
          "{deleteTarget?.name}" will be hidden from billing but its history will be preserved.
        </p>
      </Modal>
    </div>
  )
}

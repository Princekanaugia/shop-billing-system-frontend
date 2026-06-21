import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getSuppliers, createSupplier, getPurchaseOrders, createPurchaseOrder, receivePurchaseOrder } from '../api/suppliers'
import { getProducts } from '../api/products'
import { DataTable, type Column } from '../components/ui/DataTable'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { SidePanel } from '../components/ui/SidePanel'
import { Input } from '../components/ui/Input'
import { Select } from '../components/ui/Select'
import { formatCurrency, formatDate } from '../lib/formatters'
import { toast } from '../store/toastStore'
import { extractErrorMessage } from '../api/client'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { supplierSchema, purchaseOrderSchema, type SupplierFormData, type PurchaseOrderFormData } from '../lib/schemas/invoices'
import type { Supplier, PurchaseOrder } from '../types'

type TabView = 'suppliers' | 'purchase-orders'

export function SuppliersPage() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<TabView>('purchase-orders')
  const [supplierPage, setSupplierPage] = useState(1)
  const [poPage, setPoPage] = useState(1)
  const [supplierPanel, setSupplierPanel] = useState(false)
  const [poPanel, setPoPanel] = useState(false)
  const [receiveTarget, setReceiveTarget] = useState<PurchaseOrder | null>(null)

  const { data: suppliersData, isLoading: loadingSuppliers } = useQuery({
    queryKey: ['suppliers', supplierPage],
    queryFn: () => getSuppliers({ page: supplierPage, limit: 20 }),
  })

  const { data: posData, isLoading: loadingPos } = useQuery({
    queryKey: ['purchase-orders', poPage],
    queryFn: () => getPurchaseOrders({ page: poPage, limit: 20 }),
  })

  const { data: productsData } = useQuery({
    queryKey: ['products-all'],
    queryFn: () => getProducts({ limit: 200 }),
  })

  const suppliers = suppliersData?.data ?? []
  const products = productsData?.data ?? []

  // Supplier form
  const { register: regS, handleSubmit: handleS, reset: resetS, formState: { errors: errS } } =
    useForm<SupplierFormData>({ resolver: zodResolver(supplierSchema) })

  const supplierMutation = useMutation({
    mutationFn: (data: SupplierFormData) => createSupplier(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suppliers'] })
      toast.success('Supplier added')
      setSupplierPanel(false)
      resetS()
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  // PO form
  const { register: regPO, handleSubmit: handlePO, reset: resetPO, control: controlPO, formState: { errors: errPO } } =
    useForm<PurchaseOrderFormData>({
      resolver: zodResolver(purchaseOrderSchema),
      defaultValues: { items: [{ product_id: '', quantity: 1, unit_cost: 0 }] },
    })

  const { fields, append, remove } = useFieldArray({ control: controlPO, name: 'items' })

  const poMutation = useMutation({
    mutationFn: (data: PurchaseOrderFormData) => createPurchaseOrder(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchase-orders'] })
      toast.success('Purchase order created')
      setPoPanel(false)
      resetPO()
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const receiveMutation = useMutation({
    mutationFn: (id: string) => receivePurchaseOrder(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchase-orders'] })
      qc.invalidateQueries({ queryKey: ['products'] })
      toast.success('Purchase order marked as received — stock updated')
      setReceiveTarget(null)
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const supplierCols: Column<Supplier>[] = [
    { key: 'name', header: 'Name', render: (s) => <span className="font-medium">{s.name}</span> },
    { key: 'phone', header: 'Phone', render: (s) => s.phone ?? <span className="text-gray-400">—</span> },
    { key: 'email', header: 'Email', render: (s) => s.email ?? <span className="text-gray-400">—</span> },
    { key: 'joined', header: 'Added', render: (s) => formatDate(s.created_at) },
  ]

  const poCols: Column<PurchaseOrder>[] = [
    { key: 'id', header: 'PO #', render: (po) => <span className="font-mono text-xs">{po.id.slice(0, 8)}…</span> },
    { key: 'supplier', header: 'Supplier', render: (po) => po.supplier?.name ?? '—' },
    { key: 'date', header: 'Date', render: (po) => formatDate(po.created_at) },
    { key: 'total', header: 'Total', render: (po) => <span className="tabular-nums">{formatCurrency(po.total)}</span> },
    { key: 'status', header: 'Status', render: (po) => <Badge variant={po.status}>{po.status}</Badge> },
    {
      key: 'actions',
      header: '',
      render: (po) =>
        po.status === 'pending' ? (
          <button onClick={() => setReceiveTarget(po)} className="text-xs text-green-600 hover:underline">
            Mark Received
          </button>
        ) : null,
    },
  ]

  const supplierOptions = suppliers.map((s) => ({ value: s.id, label: s.name }))
  const productOptions = products.map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` }))

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Suppliers & Purchase Orders</h1>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setSupplierPanel(true)}>+ Supplier</Button>
          <Button onClick={() => setPoPanel(true)}>+ Purchase Order</Button>
        </div>
      </div>

      <div className="flex gap-1 border-b border-gray-200">
        {([['purchase-orders', 'Purchase Orders'], ['suppliers', 'Suppliers']] as [TabView, string][]).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === key ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'suppliers' && (
        <DataTable
          columns={supplierCols}
          data={suppliersData?.data ?? []}
          keyExtractor={(s) => s.id}
          isLoading={loadingSuppliers}
          total={suppliersData?.meta.total}
          page={supplierPage}
          limit={20}
          onPageChange={setSupplierPage}
          emptyMessage="No suppliers yet."
        />
      )}

      {tab === 'purchase-orders' && (
        <DataTable
          columns={poCols}
          data={posData?.data ?? []}
          keyExtractor={(po) => po.id}
          isLoading={loadingPos}
          total={posData?.meta.total}
          page={poPage}
          limit={20}
          onPageChange={setPoPage}
          emptyMessage="No purchase orders yet."
        />
      )}

      {/* Add supplier */}
      <SidePanel
        open={supplierPanel}
        onClose={() => setSupplierPanel(false)}
        title="Add Supplier"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSupplierPanel(false)}>Cancel</Button>
            <Button type="submit" form="supplier-form" loading={supplierMutation.isPending}>Add Supplier</Button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={handleS((d) => supplierMutation.mutate(d))} className="space-y-4">
          <Input label="Name" error={errS.name?.message} {...regS('name')} />
          <Input label="Phone (optional)" {...regS('phone')} />
          <Input label="Email (optional)" type="email" {...regS('email')} />
          <Input label="Address (optional)" {...regS('address')} />
        </form>
      </SidePanel>

      {/* Create PO */}
      <SidePanel
        open={poPanel}
        onClose={() => setPoPanel(false)}
        title="New Purchase Order"
        width="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPoPanel(false)}>Cancel</Button>
            <Button type="submit" form="po-form" loading={poMutation.isPending}>Create PO</Button>
          </>
        }
      >
        <form id="po-form" onSubmit={handlePO((d) => poMutation.mutate(d))} className="space-y-4">
          <Select
            label="Supplier"
            options={[{ value: '', label: 'Select supplier…' }, ...supplierOptions]}
            error={errPO.supplier_id?.message}
            {...regPO('supplier_id')}
          />
          <Input label="Notes (optional)" {...regPO('notes')} />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-700">Items</p>
              <button
                type="button"
                onClick={() => append({ product_id: '', quantity: 1, unit_cost: 0 })}
                className="text-xs text-primary-600 hover:underline"
              >
                + Add item
              </button>
            </div>
            {fields.map((field, idx) => (
              <div key={field.id} className="flex items-start gap-2 rounded-lg border border-gray-200 p-3">
                <div className="flex-1 space-y-2">
                  <Select
                    options={[{ value: '', label: 'Select product…' }, ...productOptions]}
                    error={errPO.items?.[idx]?.product_id?.message}
                    {...regPO(`items.${idx}.product_id`)}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      label="Qty"
                      type="number"
                      min={1}
                      step="0.01"
                      error={errPO.items?.[idx]?.quantity?.message}
                      {...regPO(`items.${idx}.quantity`, { valueAsNumber: true })}
                    />
                    <Input
                      label="Unit Cost (₹)"
                      type="number"
                      step="0.01"
                      error={errPO.items?.[idx]?.unit_cost?.message}
                      {...regPO(`items.${idx}.unit_cost`, { valueAsNumber: true })}
                    />
                  </div>
                </div>
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(idx)}
                    className="mt-1 text-red-400 hover:text-red-600"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            ))}
          </div>
        </form>
      </SidePanel>

      {/* Receive confirm */}
      <Modal
        open={!!receiveTarget}
        onClose={() => setReceiveTarget(null)}
        title="Mark as Received?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReceiveTarget(null)}>Cancel</Button>
            <Button onClick={() => receiveTarget && receiveMutation.mutate(receiveTarget.id)} loading={receiveMutation.isPending}>
              Confirm Receipt
            </Button>
          </>
        }
      >
        <p className="text-sm text-gray-600">
          Marking this PO as received will update stock levels for all items. This cannot be undone.
        </p>
      </Modal>
    </div>
  )
}

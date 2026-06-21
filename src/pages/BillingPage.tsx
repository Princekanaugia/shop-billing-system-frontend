import { useEffect, useRef, useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { getProducts, getCategories } from '../api/products'
import { getCustomers, createCustomer } from '../api/customers'
import { createInvoice, getInvoicePdfUrl } from '../api/invoices'
import { useCartStore } from '../store/cartStore'
import { toast } from '../store/toastStore'
import { extractErrorMessage } from '../api/client'
import { useDebounce } from '../hooks/useDebounce'
import { ProductCard } from '../components/billing/ProductCard'
import { CartLineItem } from '../components/billing/CartLineItem'
import { SearchInput } from '../components/ui/SearchInput'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input } from '../components/ui/Input'
import { formatCurrency } from '../lib/formatters'
import type { Invoice, Product, Customer, PaymentMethod } from '../types'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { customerSchema, type CustomerFormData } from '../lib/schemas/customers'

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
]

export function BillingPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const searchRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState<string>('')
  const [customerSearch, setCustomerSearch] = useState('')
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)
  const [showNewCustomerModal, setShowNewCustomerModal] = useState(false)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [completedInvoice, setCompletedInvoice] = useState<Invoice | null>(null)
  const [clearConfirm, setClearConfirm] = useState(false)
  const debouncedSearch = useDebounce(search, 300)
  const debouncedCustomerSearch = useDebounce(customerSearch, 300)

  // Barcode scanner state
  const barcodeBuffer = useRef('')
  const barcodeTimer = useRef<ReturnType<typeof setTimeout>>()

  const {
    items,
    customerId,
    discountTotal,
    paymentMethod,
    idempotencyKey,
    addItem,
    removeItem,
    updateQuantity,
    setCustomer,
    setDiscount,
    setPaymentMethod,
    clearCart,
    subtotal,
    taxTotal,
    grandTotal,
  } = useCartStore()

  const cartSubtotal = subtotal()
  const cartTax = taxTotal()
  const cartGrand = grandTotal()

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: getCategories,
  })

  const { data: productsData, isLoading: loadingProducts } = useQuery({
    queryKey: ['products', debouncedSearch, categoryId],
    queryFn: () =>
      getProducts({ search: debouncedSearch || undefined, category_id: categoryId || undefined, limit: 60 }),
  })

  const { data: customersData } = useQuery({
    queryKey: ['customers-search', debouncedCustomerSearch],
    queryFn: () => getCustomers({ search: debouncedCustomerSearch, limit: 10 }),
    enabled: debouncedCustomerSearch.length > 0,
  })

  const products = productsData?.data ?? []
  const customers = customersData?.data ?? []

  // Find customer name for display
  const selectedCustomer = customers.find((c: Customer) => c.id === customerId)

  // Barcode scanner detection (keyboard wedge sends chars < 50ms apart, ends with Enter)
  const handleBarcodeKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.target !== document.body && e.target !== searchRef.current) return
      if (e.key === 'Enter' && barcodeBuffer.current.length > 2) {
        const sku = barcodeBuffer.current.trim()
        barcodeBuffer.current = ''
        clearTimeout(barcodeTimer.current)
        const match = products.find((p: Product) => p.sku === sku)
        if (match) {
          addItem(match)
          toast.success(`Added: ${match.name}`)
        } else {
          toast.warning(`SKU not found: ${sku}`)
        }
        return
      }
      if (e.key.length === 1) {
        barcodeBuffer.current += e.key
        clearTimeout(barcodeTimer.current)
        barcodeTimer.current = setTimeout(() => {
          barcodeBuffer.current = ''
        }, 100)
      }
    },
    [products, addItem]
  )

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault()
        searchRef.current?.focus()
      }
      if (e.key === 'F9') {
        e.preventDefault()
        if (items.length > 0) finalizeMutation.mutate()
      }
      if (e.key === 'Escape' && items.length > 0 && !showSuccessModal && !showNewCustomerModal) {
        setClearConfirm(true)
      }
    }
    window.addEventListener('keydown', handler)
    window.addEventListener('keydown', handleBarcodeKey)
    return () => {
      window.removeEventListener('keydown', handler)
      window.removeEventListener('keydown', handleBarcodeKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length, showSuccessModal, showNewCustomerModal, handleBarcodeKey])

  const finalizeMutation = useMutation({
    mutationFn: () =>
      createInvoice(
        {
          customer_id: customerId,
          items: items.map((i) => ({
            product_id: i.product_id,
            quantity: i.quantity,
            unit_price: i.unit_price,
          })),
          discount_total: discountTotal,
          payment: { method: paymentMethod, amount: cartGrand },
        },
        idempotencyKey
      ),
    onSuccess: (invoice) => {
      setCompletedInvoice(invoice)
      setShowSuccessModal(true)
      qc.invalidateQueries({ queryKey: ['products'] })
      qc.invalidateQueries({ queryKey: ['invoices'] })
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err))
    },
  })

  const createCustomerMutation = useMutation({
    mutationFn: (data: CustomerFormData) => createCustomer(data),
    onSuccess: (customer) => {
      setCustomer(customer.id)
      setCustomerSearch(customer.name)
      setShowNewCustomerModal(false)
      qc.invalidateQueries({ queryKey: ['customers-search'] })
      toast.success(`Customer "${customer.name}" added`)
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const {
    register: regCustomer,
    handleSubmit: handleCustomerSubmit,
    formState: { errors: customerErrors },
    reset: resetCustomer,
  } = useForm<CustomerFormData>({ resolver: zodResolver(customerSchema) })

  function handleNewInvoice() {
    clearCart()
    setCompletedInvoice(null)
    setShowSuccessModal(false)
    setCustomerSearch('')
  }

  const cartInProductIds = new Set(items.map((i) => i.product_id))

  return (
    <div className="flex h-[calc(100vh-3.5rem)] gap-0 -m-6">
      {/* LEFT: Products */}
      <div className="flex flex-col flex-[7] border-r border-gray-200 overflow-hidden bg-white">
        {/* Search + category filters */}
        <div className="border-b border-gray-200 p-4 space-y-3">
          <SearchInput
            ref={searchRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch('')}
            placeholder="Search products or scan barcode... (F2)"
          />
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              onClick={() => setCategoryId('')}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                categoryId === ''
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategoryId(cat.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  categoryId === cat.id
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Product grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {loadingProducts ? (
            <div className="flex h-32 items-center justify-center text-sm text-gray-400">
              Loading products...
            </div>
          ) : products.length === 0 ? (
            <div className="flex h-32 items-center justify-center text-sm text-gray-400">
              No products found.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {products.map((product: Product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAdd={addItem}
                  inCart={cartInProductIds.has(product.id)}
                />
              ))}
            </div>
          )}
        </div>

        <p className="border-t border-gray-100 px-4 py-2 text-xs text-gray-400">
          Shortcuts: <kbd className="font-mono bg-gray-100 px-1 rounded">F2</kbd> Search &nbsp;
          <kbd className="font-mono bg-gray-100 px-1 rounded">F9</kbd> Finalize &nbsp;
          <kbd className="font-mono bg-gray-100 px-1 rounded">Esc</kbd> Clear cart
        </p>
      </div>

      {/* RIGHT: Cart */}
      <div className="flex flex-[3] flex-col bg-gray-50 overflow-hidden min-w-[300px]">
        <div className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
          <h2 className="font-semibold text-gray-900">
            Cart {items.length > 0 && <span className="text-primary-600">({items.length})</span>}
          </h2>
          {items.length > 0 && (
            <button
              onClick={() => setClearConfirm(true)}
              className="text-xs text-red-500 hover:text-red-700"
            >
              Clear
            </button>
          )}
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto px-4 py-2">
          {items.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center gap-2 text-gray-400">
              <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <p className="text-sm">Cart is empty</p>
              <p className="text-xs">Click a product or scan barcode</p>
            </div>
          ) : (
            items.map((item) => (
              <CartLineItem
                key={item.product_id}
                item={item}
                onQuantityChange={updateQuantity}
                onRemove={removeItem}
              />
            ))
          )}
        </div>

        {/* Bottom controls */}
        <div className="border-t border-gray-200 bg-white px-4 pb-4 pt-3 space-y-3">
          {/* Customer */}
          <div className="relative">
            <label className="mb-1 block text-xs font-medium text-gray-500">Customer (optional)</label>
            <input
              type="text"
              value={customerId ? (selectedCustomer?.name ?? customerSearch) : customerSearch}
              onChange={(e) => {
                setCustomerSearch(e.target.value)
                setCustomer(null)
                setShowCustomerDropdown(true)
              }}
              onFocus={() => setShowCustomerDropdown(true)}
              placeholder="Search customer..."
              className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            {showCustomerDropdown && customerSearch && (
              <div className="absolute z-10 mt-1 w-full rounded-lg border border-gray-200 bg-white shadow-lg">
                {customers.length === 0 ? (
                  <div className="px-3 py-2">
                    <p className="text-xs text-gray-500 mb-1">No customers found.</p>
                    <button
                      className="text-xs text-primary-600 hover:underline"
                      onClick={() => {
                        setShowNewCustomerModal(true)
                        setShowCustomerDropdown(false)
                      }}
                    >
                      + Add "{customerSearch}"
                    </button>
                  </div>
                ) : (
                  <>
                    {customers.map((c: Customer) => (
                      <button
                        key={c.id}
                        className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 flex items-center justify-between"
                        onClick={() => {
                          setCustomer(c.id)
                          setCustomerSearch(c.name)
                          setShowCustomerDropdown(false)
                        }}
                      >
                        <span>{c.name}</span>
                        <span className="text-xs text-gray-400">{c.phone}</span>
                      </button>
                    ))}
                    <button
                      className="w-full px-3 py-2 text-left text-xs text-primary-600 hover:bg-gray-50 border-t border-gray-100"
                      onClick={() => {
                        setShowNewCustomerModal(true)
                        setShowCustomerDropdown(false)
                      }}
                    >
                      + Add new customer
                    </button>
                  </>
                )}
              </div>
            )}
            {customerId && (
              <button
                className="absolute right-2 top-7 text-gray-400 hover:text-gray-600"
                onClick={() => {
                  setCustomer(null)
                  setCustomerSearch('')
                }}
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          {/* Discount */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">Discount (₹)</label>
            <input
              type="number"
              min={0}
              max={cartSubtotal}
              value={discountTotal || ''}
              onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
              placeholder="0.00"
              className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          {/* Payment method */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">Payment Method</label>
            <div className="grid grid-cols-2 gap-1.5">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m.value}
                  onClick={() => setPaymentMethod(m.value)}
                  className={`rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                    paymentMethod === m.value
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Totals */}
          <div className="rounded-lg bg-gray-50 border border-gray-200 px-3 py-2.5 space-y-1.5">
            <div className="flex justify-between text-sm text-gray-600">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatCurrency(cartSubtotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-gray-600">
              <span>GST</span>
              <span className="tabular-nums">{formatCurrency(cartTax)}</span>
            </div>
            {discountTotal > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Discount</span>
                <span className="tabular-nums">−{formatCurrency(discountTotal)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-gray-200 pt-1.5 font-bold text-gray-900">
              <span>Total</span>
              <span className="tabular-nums text-lg">{formatCurrency(cartGrand)}</span>
            </div>
          </div>

          <Button
            onClick={() => finalizeMutation.mutate()}
            loading={finalizeMutation.isPending}
            disabled={items.length === 0}
            size="lg"
            className="w-full"
          >
            Finalize Invoice (F9)
          </Button>
        </div>
      </div>

      {/* Clear confirm */}
      {clearConfirm && (
        <Modal
          open={clearConfirm}
          onClose={() => setClearConfirm(false)}
          title="Clear Cart?"
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setClearConfirm(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  clearCart()
                  setCustomerSearch('')
                  setClearConfirm(false)
                }}
              >
                Clear
              </Button>
            </>
          }
        >
          <p className="text-sm text-gray-600">All items in the cart will be removed.</p>
        </Modal>
      )}

      {/* New customer modal */}
      <Modal
        open={showNewCustomerModal}
        onClose={() => {
          setShowNewCustomerModal(false)
          resetCustomer()
        }}
        title="Add New Customer"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowNewCustomerModal(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="new-customer-form"
              loading={createCustomerMutation.isPending}
            >
              Add Customer
            </Button>
          </>
        }
      >
        <form
          id="new-customer-form"
          onSubmit={handleCustomerSubmit((data) => createCustomerMutation.mutate(data))}
          className="space-y-3"
        >
          <Input
            label="Name"
            placeholder="Customer name"
            defaultValue={customerSearch}
            error={customerErrors.name?.message}
            {...regCustomer('name')}
          />
          <Input
            label="Phone"
            placeholder="Phone number"
            error={customerErrors.phone?.message}
            {...regCustomer('phone')}
          />
          <Input
            label="Email (optional)"
            type="email"
            placeholder="email@example.com"
            error={customerErrors.email?.message}
            {...regCustomer('email')}
          />
        </form>
      </Modal>

      {/* Success modal */}
      <Modal
        open={showSuccessModal}
        onClose={() => {}}
        title="Invoice Created!"
        size="sm"
        footer={
          <div className="flex w-full gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                if (completedInvoice) {
                  window.open(getInvoicePdfUrl(completedInvoice.id), '_blank')
                }
              }}
            >
              Download PDF
            </Button>
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => navigate(`/invoices/${completedInvoice?.id}`)}
            >
              View Invoice
            </Button>
            <Button className="flex-1" onClick={handleNewInvoice}>
              New Invoice
            </Button>
          </div>
        }
      >
        <div className="text-center py-2">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
            <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <p className="font-semibold text-gray-900">{completedInvoice?.invoice_number}</p>
          <p className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
            {formatCurrency(completedInvoice?.grand_total ?? 0)}
          </p>
          <p className="text-sm text-gray-500 mt-1 capitalize">
            {completedInvoice?.payment_status} · {paymentMethod}
          </p>
        </div>
      </Modal>
    </div>
  )
}

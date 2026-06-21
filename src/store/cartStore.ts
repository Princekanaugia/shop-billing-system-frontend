import { create } from 'zustand'
import { generateIdempotencyKey } from '../lib/idempotency'
import type { CartItem, Product, PaymentMethod } from '../types'

interface CartState {
  items: CartItem[]
  customerId: string | null
  discountTotal: number
  paymentMethod: PaymentMethod
  idempotencyKey: string

  addItem: (product: Product) => void
  removeItem: (productId: string) => void
  updateQuantity: (productId: string, quantity: number) => void
  setCustomer: (customerId: string | null) => void
  setDiscount: (amount: number) => void
  setPaymentMethod: (method: PaymentMethod) => void
  clearCart: () => void

  subtotal: () => number
  taxTotal: () => number
  grandTotal: () => number
}

export const useCartStore = create<CartState>()((set, get) => ({
  items: [],
  customerId: null,
  discountTotal: 0,
  paymentMethod: 'cash',
  idempotencyKey: generateIdempotencyKey(),

  addItem: (product) => {
    set((state) => {
      const existing = state.items.find((i) => i.product_id === product.id)
      if (existing) {
        return {
          items: state.items.map((i) =>
            i.product_id === product.id ? { ...i, quantity: i.quantity + 1 } : i
          ),
        }
      }
      return {
        items: [
          ...state.items,
          {
            product_id: product.id,
            product,
            quantity: 1,
            unit_price: product.price,
          },
        ],
      }
    })
  },

  removeItem: (productId) => {
    set((state) => ({ items: state.items.filter((i) => i.product_id !== productId) }))
  },

  updateQuantity: (productId, quantity) => {
    if (quantity <= 0) {
      get().removeItem(productId)
      return
    }
    set((state) => ({
      items: state.items.map((i) =>
        i.product_id === productId ? { ...i, quantity } : i
      ),
    }))
  },

  setCustomer: (customerId) => set({ customerId }),
  setDiscount: (discountTotal) => set({ discountTotal }),
  setPaymentMethod: (paymentMethod) => set({ paymentMethod }),

  clearCart: () =>
    set({
      items: [],
      customerId: null,
      discountTotal: 0,
      paymentMethod: 'cash',
      idempotencyKey: generateIdempotencyKey(),
    }),

  subtotal: () => {
    const { items } = get()
    return items.reduce((sum, i) => sum + i.unit_price * i.quantity, 0)
  },

  taxTotal: () => {
    const { items } = get()
    return items.reduce((sum, i) => {
      const lineTotal = i.unit_price * i.quantity
      return sum + lineTotal * (i.product.tax_rate / 100)
    }, 0)
  },

  grandTotal: () => {
    const { discountTotal } = get()
    return get().subtotal() + get().taxTotal() - discountTotal
  },
}))

import { formatCurrency } from '../../lib/formatters'
import type { CartItem } from '../../types'

interface CartLineItemProps {
  item: CartItem
  onQuantityChange: (productId: string, quantity: number) => void
  onRemove: (productId: string) => void
}

export function CartLineItem({ item, onQuantityChange, onRemove }: CartLineItemProps) {
  const lineTotal = item.unit_price * item.quantity
  const taxAmount = lineTotal * (item.product.tax_rate / 100)

  return (
    <div className="flex flex-col gap-1 py-2.5 border-b border-gray-100 last:border-0">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-800 truncate">{item.product.name}</p>
          <p className="text-xs text-gray-400">{formatCurrency(item.unit_price)} each</p>
        </div>
        <button
          type="button"
          onClick={() => onRemove(item.product_id)}
          className="shrink-0 text-gray-300 hover:text-red-500 transition-colors p-0.5"
          aria-label="Remove item"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onQuantityChange(item.product_id, item.quantity - 1)}
            className="flex h-6 w-6 items-center justify-center rounded border border-gray-300 text-gray-600 hover:bg-gray-100 transition-colors text-sm font-bold"
          >
            −
          </button>
          <input
            type="number"
            min={1}
            max={item.product.stock_qty}
            value={item.quantity}
            onChange={(e) => {
              const val = parseInt(e.target.value)
              if (!isNaN(val) && val > 0) onQuantityChange(item.product_id, val)
            }}
            className="w-12 rounded border border-gray-300 px-1 py-0.5 text-center text-sm focus:outline-none focus:ring-1 focus:ring-primary-500 tabular-nums"
          />
          <button
            type="button"
            onClick={() => onQuantityChange(item.product_id, item.quantity + 1)}
            disabled={item.quantity >= item.product.stock_qty}
            className="flex h-6 w-6 items-center justify-center rounded border border-gray-300 text-gray-600 hover:bg-gray-100 transition-colors text-sm font-bold disabled:opacity-40"
          >
            +
          </button>
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold text-gray-900 tabular-nums">
            {formatCurrency(lineTotal)}
          </p>
          {item.product.tax_rate > 0 && (
            <p className="text-xs text-gray-400 tabular-nums">
              +{formatCurrency(taxAmount)} GST
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

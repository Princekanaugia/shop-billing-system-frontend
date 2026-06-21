import { cn } from '../../lib/cn'
import { formatCurrency } from '../../lib/formatters'
import type { Product } from '../../types'

interface ProductCardProps {
  product: Product
  onAdd: (product: Product) => void
  inCart?: boolean
}

export function ProductCard({ product, onAdd, inCart }: ProductCardProps) {
  const isLowStock = product.stock_qty <= product.reorder_level
  const outOfStock = product.stock_qty <= 0

  return (
    <button
      type="button"
      onClick={() => !outOfStock && onAdd(product)}
      disabled={outOfStock}
      className={cn(
        'relative flex flex-col gap-1 rounded-lg border p-3 text-left transition-all',
        'hover:border-primary-400 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary-400',
        outOfStock
          ? 'border-gray-200 bg-gray-50 opacity-50 cursor-not-allowed'
          : inCart
          ? 'border-primary-400 bg-primary-50 shadow-sm'
          : 'border-gray-200 bg-white hover:bg-gray-50'
      )}
    >
      {inCart && (
        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary-600 text-xs text-white font-bold">
          ✓
        </span>
      )}
      <p className="pr-6 text-sm font-semibold text-gray-800 leading-tight line-clamp-2">
        {product.name}
      </p>
      <p className="text-xs text-gray-400">{product.sku}</p>
      <p className="mt-1 text-sm font-bold text-gray-900 tabular-nums">
        {formatCurrency(product.price)}
      </p>
      <div className="flex items-center justify-between mt-1">
        <span
          className={cn(
            'text-xs',
            outOfStock
              ? 'text-red-500 font-medium'
              : isLowStock
              ? 'text-amber-500 font-medium'
              : 'text-gray-400'
          )}
        >
          {outOfStock ? 'Out of stock' : `${product.stock_qty} ${product.unit}`}
          {isLowStock && !outOfStock && ' (low)'}
        </span>
        {product.tax_rate > 0 && (
          <span className="text-xs text-gray-400">{product.tax_rate}% GST</span>
        )}
      </div>
    </button>
  )
}

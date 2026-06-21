import { z } from 'zod'

export const productSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  sku: z.string().min(1, 'SKU is required'),
  category_id: z.string().nullable().optional(),
  price: z.number().min(0, 'Price must be non-negative'),
  cost_price: z.number().min(0, 'Cost price must be non-negative'),
  tax_rate: z.number().min(0).max(100, 'Tax rate must be between 0 and 100'),
  unit: z.string().min(1, 'Unit is required'),
  stock_qty: z.number().min(0, 'Stock quantity must be non-negative'),
  reorder_level: z.number().min(0, 'Reorder level must be non-negative'),
})

export const stockAdjustmentSchema = z.object({
  quantity: z.number().refine((n) => n !== 0, 'Quantity cannot be zero'),
  reason: z.string().min(1, 'Reason is required'),
})

export type ProductFormData = z.infer<typeof productSchema>
export type StockAdjustmentFormData = z.infer<typeof stockAdjustmentSchema>

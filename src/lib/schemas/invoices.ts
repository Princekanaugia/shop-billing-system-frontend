import { z } from 'zod'

export const creditNoteSchema = z.object({
  reason: z.string().min(1, 'Reason is required'),
  amount: z.number().min(0.01, 'Amount must be greater than 0'),
})

export const addPaymentSchema = z.object({
  amount: z.number().min(0.01, 'Amount must be greater than 0'),
  method: z.enum(['cash', 'card', 'upi', 'bank_transfer']),
})

export const supplierSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().nullable().optional(),
  email: z.string().email('Invalid email').nullable().optional(),
  address: z.string().nullable().optional(),
})

export const purchaseOrderSchema = z.object({
  supplier_id: z.string().min(1, 'Supplier is required'),
  notes: z.string().nullable().optional(),
  items: z
    .array(
      z.object({
        product_id: z.string().min(1, 'Product is required'),
        quantity: z.number().min(1, 'Quantity must be at least 1'),
        unit_cost: z.number().min(0, 'Unit cost must be non-negative'),
      })
    )
    .min(1, 'At least one item is required'),
})

export const userInviteSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email'),
  role: z.enum(['manager', 'cashier']),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

export type CreditNoteFormData = z.infer<typeof creditNoteSchema>
export type AddPaymentFormData = z.infer<typeof addPaymentSchema>
export type SupplierFormData = z.infer<typeof supplierSchema>
export type PurchaseOrderFormData = z.infer<typeof purchaseOrderSchema>
export type UserInviteFormData = z.infer<typeof userInviteSchema>

export type Role = 'owner' | 'manager' | 'cashier'

export interface AuthUser {
  id: string
  role: Role
  tenant_id: string
}

export interface User {
  id: string
  tenant_id: string
  name: string
  email: string
  role: Role
  is_active: boolean
  created_at: string
}

export interface Category {
  id: string
  tenant_id: string
  name: string
}

export interface Product {
  id: string
  tenant_id: string
  category_id: string | null
  category?: Category
  name: string
  sku: string
  unit: string
  price: number
  cost_price: number
  tax_rate: number
  stock_qty: number
  reorder_level: number
  is_active: boolean
  created_at: string
}

export interface Customer {
  id: string
  tenant_id: string
  name: string
  phone: string
  email: string | null
  address: string | null
  created_at: string
}

export type InvoiceStatus = 'draft' | 'finalized' | 'void'
export type PaymentStatus = 'unpaid' | 'partial' | 'paid'
export type PaymentMethod = 'cash' | 'card' | 'upi' | 'bank_transfer'

export interface InvoiceItem {
  id: string
  tenant_id: string
  invoice_id: string
  product_id: string
  product?: Product
  quantity: number
  unit_price: number
  tax_rate: number
  line_total: number
}

export interface Payment {
  id: string
  tenant_id: string
  invoice_id: string
  amount: number
  method: PaymentMethod
  paid_at: string
}

export interface CreditNote {
  id: string
  tenant_id: string
  invoice_id: string
  reason: string
  amount: number
  created_at: string
}

export interface Invoice {
  id: string
  tenant_id: string
  invoice_number: string
  customer_id: string | null
  customer?: Customer
  created_by: string
  creator?: User
  status: InvoiceStatus
  subtotal: number
  tax_total: number
  discount_total: number
  grand_total: number
  amount_paid: number
  payment_status: PaymentStatus
  idempotency_key: string
  created_at: string
  items?: InvoiceItem[]
  payments?: Payment[]
  credit_notes?: CreditNote[]
}

export interface Supplier {
  id: string
  tenant_id: string
  name: string
  phone: string | null
  email: string | null
  address: string | null
  created_at: string
}

export type PurchaseOrderStatus = 'pending' | 'received' | 'cancelled'

export interface PurchaseOrderItem {
  id: string
  purchase_order_id: string
  product_id: string
  product?: Product
  quantity: number
  unit_cost: number
}

export interface PurchaseOrder {
  id: string
  tenant_id: string
  supplier_id: string
  supplier?: Supplier
  status: PurchaseOrderStatus
  total: number
  notes: string | null
  created_at: string
  items?: PurchaseOrderItem[]
}

export interface StockMovement {
  id: string
  tenant_id: string
  product_id: string
  product?: Product
  type: 'purchase' | 'sale' | 'adjustment' | 'return'
  quantity: number
  reference_id: string | null
  created_at: string
}

export interface AuditLog {
  id: string
  tenant_id: string
  user_id: string
  user?: User
  action: string
  entity_type: string
  entity_id: string
  metadata: Record<string, unknown>
  created_at: string
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: {
    total: number
    page: number
    limit: number
  }
}

export interface ApiError {
  error: {
    code: string
    message: string
    details?: { field: string; issue: string }[]
  }
}

export interface AuthTokens {
  access_token: string
  refresh_token?: string
}

export interface LoginResponse extends AuthTokens {
  user: AuthUser
}

export interface SalesSummary {
  total_sales: number
  total_tax: number
  invoice_count: number
  average_order_value: number
}

export interface TopProduct {
  product_id: string
  product_name: string
  sku: string
  total_quantity: number
  total_revenue: number
}

export interface ProfitMargin {
  product_id: string
  product_name: string
  revenue: number
  cost: number
  margin: number
  margin_percent: number
}

export interface DailySales {
  date: string
  total: number
  count: number
}

export interface LowStockProduct {
  id: string
  name: string
  sku: string
  stock_qty: number
  reorder_level: number
  unit: string
}

export interface CartItem {
  product_id: string
  product: Product
  quantity: number
  unit_price: number
}

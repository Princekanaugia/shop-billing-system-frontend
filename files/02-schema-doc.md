# Database Schema Document — Multi-Tenant Shop Billing System

## 1. Multi-Tenancy Strategy
- **Model:** Shared database, shared schema, row-level isolation
- Every tenant-scoped table includes a `tenant_id UUID NOT NULL` column referencing `tenants(id)`
- Postgres **Row-Level Security (RLS)** is enabled on every tenant-scoped table; the app sets the current tenant via `SET app.current_tenant_id = '<uuid>'` per request/session, and RLS policies filter automatically
- Global/shared tables (e.g., `tenants` itself, system config) have no `tenant_id`

## 2. Entity Relationship Overview

```
tenants ──< users ──< user_roles
tenants ──< categories ──< products ──< stock_movements
tenants ──< customers
tenants ──< invoices ──< invoice_items ──> products
tenants ──< invoices ──< payments
tenants ──< invoices ──< credit_notes
tenants ──< suppliers ──< purchase_orders ──< purchase_order_items
tenants ──< idempotency_keys
tenants ──< audit_logs
```

## 3. Core Tables

### 3.1 tenants (global, no tenant_id)
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| name | TEXT | Shop/business name |
| slug | TEXT UNIQUE | Used in subdomain/URL if needed |
| plan | TEXT | free / pro / enterprise |
| is_active | BOOLEAN | For suspending tenants |
| created_at | TIMESTAMP | |

### 3.2 users
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| tenant_id | UUID FK → tenants.id | |
| name | TEXT | |
| email | TEXT | Unique per tenant (composite unique with tenant_id) |
| password_hash | TEXT | argon2 |
| role | ENUM('owner','manager','cashier') | |
| is_active | BOOLEAN | |
| created_at | TIMESTAMP | |

### 3.3 categories
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| tenant_id | UUID FK | |
| name | TEXT | |

### 3.4 products
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| tenant_id | UUID FK | |
| category_id | UUID FK → categories.id, nullable | |
| name | TEXT | |
| sku | TEXT | Unique per tenant |
| unit | TEXT | pcs / kg / litre etc. |
| price | NUMERIC(12,2) | Selling price |
| cost_price | NUMERIC(12,2) | For margin reports |
| tax_rate | NUMERIC(5,2) | e.g., GST % |
| stock_qty | NUMERIC(12,2) | Current stock (denormalized, updated via stock_movements) |
| reorder_level | NUMERIC(12,2) | For low-stock alerts |
| is_active | BOOLEAN | |
| created_at | TIMESTAMP | |

### 3.5 stock_movements
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| tenant_id | UUID FK | |
| product_id | UUID FK → products.id | |
| type | ENUM('purchase','sale','adjustment','return') | |
| quantity | NUMERIC(12,2) | Positive or negative |
| reference_id | UUID | Points to invoice_id or purchase_order_id |
| created_at | TIMESTAMP | |

### 3.6 customers
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| tenant_id | UUID FK | |
| name | TEXT | |
| phone | TEXT | |
| email | TEXT | nullable |
| address | TEXT | nullable |
| created_at | TIMESTAMP | |

### 3.7 invoices
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| tenant_id | UUID FK | |
| invoice_number | TEXT | Human-readable, unique per tenant (e.g., INV-2026-00012) |
| customer_id | UUID FK, nullable | Walk-in customers allowed |
| created_by | UUID FK → users.id | |
| status | ENUM('draft','finalized','void') | Finalized invoices are immutable |
| subtotal | NUMERIC(12,2) | |
| tax_total | NUMERIC(12,2) | |
| discount_total | NUMERIC(12,2) | |
| grand_total | NUMERIC(12,2) | |
| amount_paid | NUMERIC(12,2) | |
| payment_status | ENUM('unpaid','partial','paid') | |
| idempotency_key | UUID | Unique — prevents duplicate invoice creation |
| created_at | TIMESTAMP | |

### 3.8 invoice_items
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| tenant_id | UUID FK | |
| invoice_id | UUID FK → invoices.id | |
| product_id | UUID FK → products.id | |
| quantity | NUMERIC(12,2) | |
| unit_price | NUMERIC(12,2) | Price at time of sale (snapshot, not live product price) |
| tax_rate | NUMERIC(5,2) | Snapshot |
| line_total | NUMERIC(12,2) | |

### 3.9 payments
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| tenant_id | UUID FK | |
| invoice_id | UUID FK → invoices.id | |
| amount | NUMERIC(12,2) | |
| method | ENUM('cash','card','upi','bank_transfer') | |
| paid_at | TIMESTAMP | |

### 3.10 credit_notes
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| tenant_id | UUID FK | |
| invoice_id | UUID FK → invoices.id | Original invoice being corrected |
| reason | TEXT | |
| amount | NUMERIC(12,2) | |
| created_at | TIMESTAMP | |

### 3.11 suppliers / purchase_orders / purchase_order_items
Standard supplier-side mirror of invoices, used for restocking. Same `tenant_id` isolation pattern applies.

### 3.12 idempotency_keys
| Column | Type | Notes |
|---|---|---|
| key | UUID PK | |
| tenant_id | UUID FK | |
| response_body | JSONB | |
| status_code | INT | |
| created_at | TIMESTAMP | |

### 3.13 audit_logs
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| tenant_id | UUID FK | |
| user_id | UUID FK | |
| action | TEXT | e.g., "invoice.void", "product.price_change" |
| entity_type | TEXT | |
| entity_id | UUID | |
| metadata | JSONB | Before/after values |
| created_at | TIMESTAMP | |

## 4. Key Constraints & Rules
- `invoices.invoice_number` and `idempotency_key` are unique **per tenant**, not globally — composite unique constraint `(tenant_id, invoice_number)`
- Finalized invoices are **never updated**; corrections go through `credit_notes`
- `products.stock_qty` is denormalized for fast reads but must always be derivable from `SUM(stock_movements.quantity)` — reconciliation job recommended weekly
- All monetary columns use `NUMERIC(12,2)`, never `FLOAT`, to avoid rounding errors

## 5. Example RLS Policy (Postgres)
```sql
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_invoices ON invoices
  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);
```
This pattern is repeated on every tenant-scoped table.

## 6. Indexing Recommendations
- `(tenant_id, created_at)` on `invoices` — for dashboard/date-range queries
- `(tenant_id, sku)` unique on `products`
- `(tenant_id, email)` unique on `users`
- `(tenant_id, status)` on `invoices` — fast filtering of draft/finalized/void

# API Documentation — Multi-Tenant Shop Billing System

## 1. Conventions
- Base URL: `/api/v1`
- Format: JSON request/response
- Auth: `Authorization: Bearer <JWT>` header on all endpoints except `/auth/*`
- JWT claims: `{ user_id, tenant_id, role, exp }` — every request is auto-scoped to the tenant in the token, never trust a `tenant_id` passed in the request body/query
- Idempotency: financial write endpoints accept an `Idempotency-Key` header (UUID)
- Errors follow a consistent shape:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "quantity must be greater than 0",
    "details": [{ "field": "quantity", "issue": "min" }]
  }
}
```
- Pagination: `?page=1&limit=20` on list endpoints, response includes `{ data: [...], meta: { total, page, limit } }`

## 2. Auth

### POST /auth/register
Registers a new tenant + owner user (signup flow).
```json
// Request
{ "shop_name": "Sharma Electronics", "owner_name": "Raj Sharma", "email": "raj@example.com", "password": "..." }
// Response 201
{ "tenant_id": "...", "user_id": "...", "access_token": "...", "refresh_token": "..." }
```

### POST /auth/login
```json
// Request
{ "email": "raj@example.com", "password": "..." }
// Response 200
{ "access_token": "...", "refresh_token": "...", "user": { "id": "...", "role": "owner", "tenant_id": "..." } }
```

### POST /auth/refresh
```json
// Request
{ "refresh_token": "..." }
// Response 200
{ "access_token": "..." }
```

### POST /auth/logout
Invalidates refresh token (server-side blacklist in Redis).

## 3. Users (tenant-scoped, owner/manager only)

| Method | Endpoint | Description |
|---|---|---|
| GET | /users | List users in current tenant |
| POST | /users | Create cashier/manager user |
| PATCH | /users/:id | Update role/status |
| DELETE | /users/:id | Deactivate user (soft delete) |

## 4. Products & Categories

| Method | Endpoint | Description |
|---|---|---|
| GET | /categories | List categories |
| POST | /categories | Create category |
| GET | /products | List products (supports `?search=`, `?category_id=`, `?low_stock=true`) |
| GET | /products/:id | Get single product |
| POST | /products | Create product |
| PATCH | /products/:id | Update product (price, stock thresholds, etc.) |
| DELETE | /products/:id | Soft delete (is_active=false) |

```json
// POST /products request
{
  "name": "Bluetooth Speaker",
  "sku": "BTS-001",
  "category_id": "...",
  "price": 1499.00,
  "cost_price": 900.00,
  "tax_rate": 18.0,
  "unit": "pcs",
  "stock_qty": 25,
  "reorder_level": 5
}
```

## 5. Stock Movements

| Method | Endpoint | Description |
|---|---|---|
| GET | /stock-movements | List movements (filter by product_id, type, date range) |
| POST | /stock-movements | Manual stock adjustment (e.g., damage, recount) |

## 6. Customers

| Method | Endpoint | Description |
|---|---|---|
| GET | /customers | List/search customers |
| POST | /customers | Create customer |
| GET | /customers/:id | Get customer + their invoice history |
| PATCH | /customers/:id | Update |

## 7. Invoices (core billing flow)

### POST /invoices
Creates a new invoice. **Requires `Idempotency-Key` header.**
```json
// Request
{
  "customer_id": "... | null",
  "items": [
    { "product_id": "...", "quantity": 2, "unit_price": 1499.00 }
  ],
  "discount_total": 0,
  "payment": { "method": "cash", "amount": 2998.00 }
}
// Response 201
{
  "id": "...",
  "invoice_number": "INV-2026-00012",
  "status": "finalized",
  "subtotal": 2998.00,
  "tax_total": 539.64,
  "grand_total": 3537.64,
  "payment_status": "paid",
  "items": [ ... ]
}
```
**Server-side behavior:** validates stock availability → locks rows → creates invoice + invoice_items → creates stock_movements (type='sale') → creates payment row → all in a single DB transaction. If idempotency key already seen, returns the original response without reprocessing.

| Method | Endpoint | Description |
|---|---|---|
| GET | /invoices | List invoices (filter by date range, status, customer) |
| GET | /invoices/:id | Get invoice detail |
| GET | /invoices/:id/pdf | Download invoice as PDF |
| POST | /invoices/:id/void | Void a draft invoice (finalized invoices cannot be voided — use credit notes) |
| POST | /invoices/:id/payments | Add a payment (for partial payment scenarios) |

### POST /invoices/:id/credit-notes
Corrects a finalized invoice without editing it.
```json
{ "reason": "Customer returned 1 item", "amount": 1499.00 }
```

## 8. Suppliers & Purchase Orders

| Method | Endpoint | Description |
|---|---|---|
| GET | /suppliers | List suppliers |
| POST | /suppliers | Create supplier |
| GET | /purchase-orders | List purchase orders |
| POST | /purchase-orders | Create PO (restocking) |
| POST | /purchase-orders/:id/receive | Mark received → creates stock_movements (type='purchase') |

## 9. Reports / Dashboard

| Method | Endpoint | Description |
|---|---|---|
| GET | /reports/sales-summary | `?from=&to=` — total sales, tax collected, invoice count |
| GET | /reports/top-products | Best-selling products in date range |
| GET | /reports/low-stock | Products at/below reorder_level |
| GET | /reports/profit-margin | Revenue vs cost_price across period |

## 10. Audit Log

| Method | Endpoint | Description |
|---|---|---|
| GET | /audit-logs | Owner/manager only — view who did what, when |

## 11. Role-Based Access Summary

| Action | Owner | Manager | Cashier |
|---|---|---|---|
| Create invoice | ✅ | ✅ | ✅ |
| Void/edit pricing | ✅ | ✅ | ❌ |
| Manage products | ✅ | ✅ | ❌ (view only) |
| Manage users | ✅ | ❌ | ❌ |
| View reports | ✅ | ✅ | ❌ |
| View audit logs | ✅ | ❌ | ❌ |

## 12. Rate Limits
- `/auth/login`: 5 requests/minute/IP
- All other endpoints: 100 requests/minute/tenant (configurable per plan tier)

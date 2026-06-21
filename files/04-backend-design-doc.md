# Backend Design Document — Multi-Tenant Shop Billing System

## 1. Architectural Style
Modular Monolith using Clean/Layered Architecture, built in NestJS. Each business domain is a self-contained module — this makes future extraction into microservices straightforward if a module (e.g., billing) ever needs independent scaling.

```
┌─────────────────────────────────────────┐
│ Presentation Layer (Controllers)         │  ← HTTP, DTO validation, auth guards
├─────────────────────────────────────────┤
│ Application Layer (Services/Use Cases)   │  ← business logic, orchestration
├─────────────────────────────────────────┤
│ Domain Layer (Entities, Value Objects)   │  ← invoice rules, tax calc, stock rules
├─────────────────────────────────────────┤
│ Infrastructure Layer (Repositories)      │  ← Prisma, Redis, S3, payment gateways
└─────────────────────────────────────────┘
```

## 2. Module Breakdown
- **AuthModule** — login, register, refresh tokens, JWT strategy, password hashing
- **TenantModule** — tenant provisioning, plan limits, RLS context middleware
- **UserModule** — user CRUD, RBAC guards
- **ProductModule** — products, categories, stock movements
- **CustomerModule** — customer CRUD
- **InvoiceModule** — invoice creation, voiding, credit notes, PDF generation (core domain)
- **PaymentModule** — payment recording, payment status reconciliation
- **SupplierModule** — suppliers, purchase orders, restocking
- **ReportModule** — read-optimized aggregation queries
- **AuditModule** — writes audit log entries via event listeners

## 3. Request Lifecycle (e.g., creating an invoice)

1. **AuthGuard** validates JWT → attaches `{ user_id, tenant_id, role }` to request context
2. **TenantContextMiddleware** runs `SET app.current_tenant_id = '<tenant_id>'` on the DB connection for this request (enables RLS)
3. **IdempotencyGuard** checks `idempotency_keys` table for the provided key; if found, short-circuits and returns the stored response
4. **ValidationPipe** validates the request DTO (Zod/class-validator)
5. **InvoiceController** calls `InvoiceService.createInvoice(dto, context)`
6. **InvoiceService** (application layer):
   - Begins a DB transaction
   - Validates stock availability for each line item (row-level lock: `SELECT ... FOR UPDATE`)
   - Calculates subtotal, tax, discount, grand_total (domain layer — pure functions, fully unit-testable)
   - Inserts invoice + invoice_items
   - Inserts stock_movements (type='sale', negative quantity)
   - Inserts payment row if payment provided
   - Commits transaction
   - Emits `InvoiceCreatedEvent`
7. **AuditModule** listens for `InvoiceCreatedEvent` → writes an audit_logs row asynchronously
8. **Response** serialized back to client; response also cached against the idempotency key

## 4. Tenant Isolation Enforcement (defense in depth)
Three layers, not just one — never rely on a single point of failure for tenant isolation:
1. **JWT-derived tenant_id** — every query in the application layer filters by `tenant_id` from the authenticated context, never from client input
2. **Postgres RLS policies** — even if application-layer filtering is missed by a bug, the database itself refuses to return rows outside the current tenant context
3. **Composite unique constraints** — `(tenant_id, sku)`, `(tenant_id, invoice_number)` etc. prevent tenants from colliding on "unique" business identifiers

## 5. Transaction & Concurrency Handling
- Invoice creation uses `SELECT ... FOR UPDATE` on product rows being purchased, to prevent two simultaneous sales from overselling the same stock
- All multi-step writes (invoice + items + stock_movements + payment) happen inside a single Prisma `$transaction`
- Idempotency key check + insert happens atomically with the main transaction to avoid race conditions on rapid double-submits

## 6. Domain Logic Isolation (why it's separated)
Tax calculation, discount application, and total computation live in pure, framework-agnostic functions:
```ts
function calculateInvoiceTotals(items: LineItem[], discount: Money): InvoiceTotals {
  // no DB calls, no HTTP, no framework dependency — fully unit-testable
}
```
This means billing-correctness can be tested with hundreds of unit test cases without spinning up a database, and the same logic could later be reused in a mobile app's offline calculation or a reporting service.

## 7. Background Jobs (BullMQ + Redis)
- `invoice-pdf-generation` — triggered after invoice finalization, generates PDF async, uploads to S3, updates invoice with PDF URL
- `low-stock-check` — scheduled hourly, flags products below reorder_level, optionally emails owner
- `stock-reconciliation` — nightly job, verifies `products.stock_qty` matches `SUM(stock_movements.quantity)`, alerts on drift

## 8. Error Handling Strategy
- Domain errors (e.g., `InsufficientStockError`) are typed exceptions caught by a global NestJS exception filter, mapped to consistent HTTP error responses
- Validation errors return 400 with field-level detail
- Auth/permission errors return 401/403 without leaking whether a resource exists in another tenant (avoid tenant enumeration)

## 9. Testing Strategy
- **Unit tests:** domain layer (tax/total calculations, stock rules) — highest coverage priority
- **Integration tests:** service layer against a test Postgres instance with RLS enabled, verifying tenant isolation explicitly (test that tenant A cannot read tenant B's invoices even via direct query)
- **E2E tests:** critical flows — login, create invoice, void invoice, low-stock alert

## 10. Scalability Path (if/when needed)
1. Start: single NestJS app + single Postgres instance
2. Read replicas for reports module once read load grows
3. Extract InvoiceModule into its own service only if billing throughput specifically becomes a bottleneck — not before
4. Move to per-tenant schema or per-tenant DB only for enterprise tenants needing stricter isolation/compliance, not as a default

# CLAUDE.md — Shop Billing System Frontend

## Project Overview

React 18 + TypeScript frontend for a multi-tenant shop billing/POS SaaS. Each tenant is one shop/business. The app is used daily by cashiers, managers, and owners — speed and correctness on the billing screen are the highest priorities.

Backend: NestJS REST API at `/api/v1` with JWT auth. Tenant context is derived entirely from the JWT — never pass `tenant_id` manually in requests.

## Tech Stack

| Concern | Library |
|---|---|
| Framework | React 18 + TypeScript |
| Build | Vite |
| Styling | Tailwind CSS |
| Server state | TanStack Query (React Query v5) |
| UI state | Zustand |
| Forms | React Hook Form + Zod |
| Routing | React Router v6 |
| Charts | Recharts |

## Project Structure

```
src/
  api/          # API client functions (one file per domain: invoices.ts, products.ts, etc.)
  components/   # Shared UI components (see Component Inventory below)
  features/     # Feature folders (billing, products, customers, invoices, reports, settings)
  hooks/        # Custom hooks (useAuth, useTenant, useCart, etc.)
  lib/          # Utilities (zod schemas, formatters, idempotency key generator)
  pages/        # Route-level page components
  store/        # Zustand stores (cart, UI state)
  types/        # Shared TypeScript types (mirrors backend DTOs)
```

## Auth & Tenant Context

- JWT is stored in memory (access token) and `httpOnly` cookie (refresh token)
- JWT claims: `{ user_id, tenant_id, role, exp }`
- Role values: `"owner" | "manager" | "cashier"`
- On 401, automatically attempt token refresh via `POST /auth/refresh`; if that fails, redirect to `/login`
- Never read `tenant_id` from user input or URL params — always derive from the decoded JWT

## Role-Based Access

Use a `<RoleGuard roles={["owner", "manager"]}>` wrapper component to hide (not just disable) UI elements and entire pages from unauthorized roles.

| Screen | Owner | Manager | Cashier |
|---|---|---|---|
| Dashboard | ✅ | ✅ | ❌ |
| Billing / POS | ✅ | ✅ | ✅ |
| Products & Inventory | ✅ | ✅ | View only |
| Customers | ✅ | ✅ | Add/search only |
| Invoices / History | ✅ | ✅ | Own only |
| Reports | ✅ | ✅ | ❌ |
| Suppliers / POs | ✅ | ✅ | ❌ |
| User Management | ✅ | ❌ | ❌ |
| Audit Log | ✅ | ❌ | ❌ |
| Settings | ✅ | ❌ | ❌ |

## Core Screens

### Billing / POS (design priority #1)
Two-column layout (70/30):
- Left: product search/scan bar, category filter tabs, product grid
- Right: cart with line items, qty steppers, customer selector, discount field, payment method, "Finalize Invoice" button

UX requirements — these are non-negotiable:
- Product add to cart must be near-instant (optimistic UI update, no full re-render)
- Barcode scanner input (keyboard-wedge) auto-adds product on SKU match
- "Finalize Invoice" button is disabled while the request is in-flight — never allow double-submit
- Always include an `Idempotency-Key` (UUID v4) header on `POST /invoices`; generate it when the cart is first created, reuse it on retries
- After finalization: success state with "Print", "Download PDF", "New Invoice" options
- Keyboard shortcuts: `F2` → focus search bar, `F9` → finalize invoice, `Esc` → clear cart

### Dashboard (Owner / Manager)
Stat cards: today's sales total, invoice count, low-stock alert count. Line chart (last 7/30 days). Top 5 products table. Quick-action links.

### Products & Inventory
Table with color-coded stock (amber/red when at or below `reorder_level`). Add/Edit via modal or side panel — not a full page navigation. Stock adjustment modal includes a reason field.

### Invoices / History
Filterable by date range, status, customer, payment status. Invoice detail shows line items, totals, payments, and actions gated by role ("Issue Credit Note", "Void").

### Reports
Date range picker for all report types. Export to CSV/PDF. Uses Recharts for charts.

## API Conventions

- Base URL: `/api/v1` (proxy via Vite dev server config)
- All requests: `Authorization: Bearer <access_token>` header
- Financial write endpoints (`POST /invoices`, payments, credit notes): include `Idempotency-Key: <uuid>` header
- Pagination: `?page=1&limit=20`, response shape: `{ data: [...], meta: { total, page, limit } }`
- Error shape:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "...",
    "details": [{ "field": "quantity", "issue": "min" }]
  }
}
```

## Data & State Rules

- Server state (products, invoices, customers, reports): TanStack Query only — do not duplicate in Zustand
- UI state (cart contents, modal open/close, sidebar state): Zustand
- Cart state lives in a Zustand store; the idempotency key is part of cart state
- After a successful invoice finalization, invalidate the relevant TanStack Query caches (`invoices`, `products` for stock updates)
- All financial figures must display with exactly 2 decimal places and the currency symbol (e.g., ₹1,499.00)

## Forms

- All forms use React Hook Form with Zod schemas for validation
- Zod schemas live in `src/lib/schemas/` and are the source of truth for field shapes — keep them aligned with backend DTOs
- Show field-level validation errors inline; show server-side errors as toasts

## Component Inventory

These shared components must exist in `src/components/`:

| Component | Notes |
|---|---|
| `Button` | primary / secondary / danger variants, loading state |
| `Input`, `Select`, `SearchInput` | SearchInput has built-in debounce |
| `DataTable` | sortable, paginated |
| `Modal`, `SidePanel` | controlled open/close |
| `Toast` | success / error / warning; every async action must show one |
| `StatCard` | dashboard metric card |
| `ProductCard` | POS grid item |
| `CartLineItem` | cart row with inline qty stepper |
| `Badge` | status labels: paid / unpaid / partial / low-stock / void / draft |
| `DateRangePicker` | used in Invoices and Reports |
| `RoleGuard` | hides children from unauthorized roles; reads role from auth context |

## Design System Rules

- **Colors:** neutral base (grays/white), one accent for primary actions, red/amber reserved strictly for warnings (low stock, void, errors)
- **Density:** billing screen is information-dense; reports/settings can be spacious
- **Numbers:** financial figures use tabular/monospace-friendly numeric style so columns align
- **Feedback:** every async action needs a visible loading state and a success/error toast — billing mistakes are costly, never leave the cashier uncertain

## Responsive Targets

1. Desktop/tablet landscape — optimize first (counter/POS setup)
2. Tablet portrait — billing screen collapses to single column, cart becomes a bottom sheet
3. Mobile — Reports and Dashboard should be readable; billing screen is not a mobile priority

## Offline / Network Loss

Full offline mode is out of scope for v1. On network loss during invoice finalization:
- Show a clear "connection lost" banner
- Queue the retry using the same idempotency key
- Never silently fail a sale

## Key Acceptance Criteria (v1)

- Cashier can complete a 3-item sale (search → add items → finalize) in under 30 seconds
- No screen requires more than 2 clicks to reach from the dashboard
- Double-clicking "Finalize Invoice" never creates two invoices
- Role-restricted screens and buttons are hidden, not just disabled
- All financial figures show 2 decimal places and currency symbol consistently

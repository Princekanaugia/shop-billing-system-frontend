# Frontend Requirement & Design Document — Multi-Tenant Shop Billing System

## 1. Goals
- Fast, keyboard-friendly billing screen (cashiers will use this all day — speed matters more than visual flourish here)
- Clear role-based navigation (owner sees everything, cashier sees only billing + their own history)
- Works well on a counter desktop/tablet in a browser (no app install needed)

## 2. Tech Choices Recap
React 18 + TypeScript, Vite, Tailwind CSS, TanStack Query, Zustand, React Hook Form + Zod, React Router v6. (See Tech Stack Doc for rationale.)

## 3. User Roles → Screen Access

| Screen | Owner | Manager | Cashier |
|---|---|---|---|
| Dashboard | ✅ | ✅ | ❌ |
| Billing/POS screen | ✅ | ✅ | ✅ |
| Products & Inventory | ✅ | ✅ | View only |
| Customers | ✅ | ✅ | ✅ (add/search only) |
| Invoices/History | ✅ | ✅ | Own invoices only |
| Reports | ✅ | ✅ | ❌ |
| Suppliers/Purchase Orders | ✅ | ✅ | ❌ |
| User Management | ✅ | ❌ | ❌ |
| Audit Log | ✅ | ❌ | ❌ |
| Settings (tenant config) | ✅ | ❌ | ❌ |

## 4. Core Screens

### 4.1 Login
- Email + password fields, "Forgot password" link
- Tenant context resolved automatically from the user's account (no manual tenant selection needed for shop staff)
- Error states: invalid credentials, account deactivated

### 4.2 Dashboard (Owner/Manager)
- Today's sales total, invoice count, low-stock alert count (cards at top)
- Sales trend chart (last 7/30 days) — Recharts line chart
- Top 5 selling products (table)
- Quick links: "New Invoice", "Add Product", "View Reports"

### 4.3 Billing / POS Screen (most-used screen — design priority #1)
**Layout:** two-column
- **Left (70%):** Product search/scan bar at top (barcode scanner support via keyboard-wedge input), product grid/list below for quick-tap selection, category filter tabs
- **Right (30%):** Running cart — line items with qty steppers, live subtotal/tax/total, customer selector (optional, searchable), discount field, payment method selector, "Finalize Invoice" button

**Key UX requirements:**
- Adding a product to cart must be near-instant (no full page reload, optimistic UI update)
- Quantity can be edited inline in the cart
- Barcode scan auto-adds product if SKU match found
- "Finalize Invoice" disabled while request in-flight (prevents double-submit; paired with backend idempotency key)
- After finalization: show success state with options "Print", "Download PDF", "New Invoice"
- Keyboard shortcuts: `F2` focus search, `F9` finalize, `Esc` clear cart (configurable)

### 4.4 Products & Inventory
- Table view: name, SKU, category, price, stock_qty (color-coded if below reorder_level), actions
- Add/Edit product form (modal or side panel, not full page nav — keeps flow fast)
- Stock adjustment modal (manual correction with reason field)
- Low-stock filter toggle

### 4.5 Customers
- Searchable table: name, phone, total purchases
- Customer detail view: contact info + invoice history list

### 4.6 Invoices / History
- Filterable table: date range, status, customer, payment status
- Invoice detail view: line items, totals, payment(s), "Download PDF", "Issue Credit Note" (owner/manager only), "Void" (only if status=draft)

### 4.7 Reports
- Sales summary (date range picker)
- Top products
- Profit margin report
- Export to CSV/PDF

### 4.8 Settings (Owner only)
- Shop info (name, address, logo upload, GST/tax number)
- Invoice numbering format
- User management (invite manager/cashier, deactivate)
- Tax rate defaults

## 5. Design System Notes
- **Color usage:** neutral base (grays/white), one accent color for primary actions (e.g., "Finalize Invoice" button), red/amber reserved strictly for warnings (low stock, void, errors) — don't overload color meaning
- **Typography:** one clear type scale; invoice/financial numbers in a tabular/monospace-friendly numeric style so columns align
- **Density:** billing screen is information-dense by necessity (cashier workflow); other screens (reports, settings) can be more spacious
- **Feedback states:** every async action (add to cart, finalize invoice, save product) needs a visible loading state and success/error toast — billing mistakes are costly, the UI should never leave the cashier uncertain whether an action succeeded

## 6. Responsive Requirements
- Primary target: desktop/tablet landscape (counter setup) — optimize for this first
- Secondary: tablet portrait should still allow billing (collapse to single column, cart becomes a bottom sheet)
- Full mobile phone support is not a priority for the billing screen, but Reports/Dashboard should be readable on mobile for owners checking sales on the go

## 7. Offline Consideration (flagged, not required for v1)
Since platform choice was "web app" (not offline-capable), full offline support is out of scope for v1. If network drops during invoice finalization, the UI should:
- Show a clear "connection lost" state
- Queue the request and retry automatically using the same idempotency key once connection returns
- Never silently fail a sale

## 8. Component Inventory (for design system / Storybook)
- Button (primary/secondary/danger variants)
- Input, Select, SearchInput (with debounce)
- DataTable (sortable, paginated)
- Modal / SidePanel
- Toast/Notification
- StatCard (dashboard metrics)
- ProductCard (POS grid item)
- CartLineItem
- Badge (status indicators: paid/unpaid/low-stock/void)
- DateRangePicker
- RoleGuard wrapper component (hides UI elements based on role from JWT)

## 9. Acceptance Criteria for v1 Frontend
- Cashier can complete a full sale (search → add items → finalize → print) in under 30 seconds for a 3-item cart
- No screen requires more than 2 clicks to reach from the dashboard
- All financial figures display with 2 decimal places and currency symbol consistently
- Role-restricted screens/buttons are hidden (not just disabled) for unauthorized roles
- Double-clicking "Finalize Invoice" never creates two invoices

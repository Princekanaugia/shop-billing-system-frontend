# Tech Stack Document — Multi-Tenant Shop Billing System

## 1. Overview
This document defines the technology stack for a multi-tenant, web-based shop billing system. Each tenant represents one shop/business. The stack is chosen for: strong transactional integrity (money/inventory), row-level tenant isolation, and the ability to scale from a single shop to many without a rewrite.

## 2. Architecture Style
- **Pattern:** Modular Monolith (Clean/Layered Architecture), split-ready into microservices later
- **Multi-tenancy model:** Shared database, shared schema, row-level isolation via `tenant_id` + Postgres Row-Level Security (RLS)
- **API style:** REST (JSON), versioned (`/api/v1/...`)

## 3. Backend

| Component | Choice | Reason |
|---|---|---|
| Language | TypeScript (Node.js 20+) | Type safety for money/quantity fields, shared types with frontend |
| Framework | NestJS | Built-in DI, modular structure maps cleanly to layered architecture, guards for tenant/role enforcement |
| ORM | Prisma | Type-safe queries, good migration tooling, supports raw SQL for RLS policies |
| Validation | class-validator / Zod | Request DTO validation at the API boundary |
| Auth | JWT (access + refresh tokens), Passport.js | Stateless auth, tenant_id + role embedded in token claims |
| Password hashing | argon2 | Stronger than bcrypt against GPU cracking |
| Background jobs | BullMQ (Redis-backed) | Invoice PDF generation, low-stock alerts, scheduled reports |
| PDF generation | Puppeteer (HTML→PDF) | Consistent, styleable invoice templates |

## 4. Database

| Component | Choice | Reason |
|---|---|---|
| Primary DB | PostgreSQL 16 | ACID compliance — mandatory for financial/inventory data |
| Isolation | Row-Level Security (RLS) policies on `tenant_id` | Prevents cross-tenant data leaks even if app-layer query is wrong |
| Caching | Redis | Session/rate-limit store, idempotency key store, product price cache |
| Search (optional, later) | PostgreSQL full-text search → Meilisearch/Elasticsearch if scale demands | Avoid premature complexity |

## 5. Frontend

| Component | Choice | Reason |
|---|---|---|
| Framework | React 18 + TypeScript | Industry standard, large ecosystem |
| Build tool | Vite | Fast dev/build cycle |
| Styling | Tailwind CSS | Rapid, consistent UI without custom CSS sprawl |
| State management | TanStack Query (server state) + Zustand (UI state) | Avoids over-using Redux for simple CRUD-heavy app |
| Forms | React Hook Form + Zod | Type-safe validation shared logic with backend DTOs |
| Routing | React Router v6 | Standard |
| Charts/reports | Recharts | Sales dashboards, stock reports |

## 6. Infrastructure & DevOps

| Component | Choice | Reason |
|---|---|---|
| Containerization | Docker + Docker Compose (dev) | Reproducible environments |
| Hosting (initial) | Railway / Render / a single VPS (DigitalOcean) | Avoid Kubernetes until multi-region/scale is real |
| CI/CD | GitHub Actions | Free tier sufficient, integrates with most hosts |
| Object storage | S3-compatible (AWS S3 / Cloudflare R2) | Tenant logos, exported reports, invoice PDFs |
| Monitoring | Sentry (errors) + simple uptime monitor | Catch billing-calculation errors in production early |
| Secrets | Environment variables via host's secret manager | Never commit secrets to repo |

## 7. Security Baseline
- HTTPS everywhere (TLS termination at host/load balancer)
- Rate limiting on auth endpoints (Redis-backed)
- RBAC: Owner / Manager / Cashier roles per tenant
- Idempotency keys on all financial write operations (invoice creation, payments, refunds)
- Audit log table for all invoice edits/voids (immutable financial records — corrections via credit notes, not row edits)
- Input validation at API boundary (DTOs), parameterized queries only (Prisma handles this by default)

## 8. Why this stack scales with uncertainty
The stack works identically for one shop or a thousand:
- Postgres + RLS handles millions of rows and tenant isolation natively
- NestJS modules can be extracted into separate services later without a rewrite
- Redis-backed job queues and caching are already multi-tenant-aware
- No premature infrastructure (Kubernetes, microservices, multi-region) until scale actually demands it

# Optic Platform Scaffold

TanStack Start scaffold for the optical shop SaaS described in the SRS. The project is set up as a modular monolith with:

- shared platform domains for tenancy, auth, catalog, inventory, sales, payments, reporting, and audit
- an optical vertical layer for prescriptions, measurements, lab work, and service events
- Prisma on PostgreSQL for the source-of-truth data model
- Cloudflare R2 access through an existing Worker URL plus auth secret
- TanStack Start server functions and request middleware for typed mutation/query boundaries

## Current scaffold coverage

- TanStack Start app shell with purpose-built routes:
  - `/`
  - `/dashboard`
  - `/optical`
  - `/reports`
  - `/setup`
  - `/api/health`
- React Query provider wiring for server-function-backed data fetching
- Prisma schema covering multi-tenant core entities plus the optical vertical
- Seed script that provisions a sample tenant, branch, role, customer, products, prescription, order, payment, and lab work item
- Basic domain tests for authorization and tenant bootstrap planning

## Local setup

1. Install dependencies:

```bash
pnpm install
```

2. Copy the example environment file and adjust secrets or connection details:

```bash
cp .env.example .env
```

If you already have your own `.env`, make sure it includes:

```bash
R2_WORKER_URL=...
R2_WORKER_AUTH_SECRET=...
```

3. Make sure local PostgreSQL is running and the target database exists.

Example database URL:

```bash
postgresql://postgres:postgres@localhost:5432/optic
```

4. Generate the Prisma client, apply the schema, and seed sample data:

```bash
pnpm db:generate
pnpm db:push
pnpm db:seed
```

5. Start the app:

```bash
pnpm dev
```

## Useful scripts

```bash
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm db:generate
pnpm db:push
pnpm db:migrate
pnpm db:seed
pnpm db:studio
```

## Codebase layout

```text
src/
  app/
    components/
    fixtures/
    navigation.ts
  platform/
    auth/
    core/
    reporting/
    tenants/
  shared/
    contracts/
    lib/
  infrastructure/
    db/
    observability/
    storage/
  routes/
    api/
```

## Recommended next implementation steps

1. Replace the bootstrap planner server function with a real Prisma transaction plus authenticated actor context.
2. Add real session/auth flows and route protection middleware.
3. Split reporting and notification workloads into background jobs backed by Redis or a queue.
4. Add migrations once the first implementation pass on the schema is settled.

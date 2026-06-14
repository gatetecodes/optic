export const platformModules = [
  {
    name: 'Platform Core',
    status: 'ready',
    detail:
      'Tenant, branch, RBAC, audit, reporting, and shared commerce contracts live here.',
  },
  {
    name: 'Retail Engine',
    status: 'ready',
    detail:
      'Catalog, inventory, procurement, sales orders, POS, and payment summaries share one model.',
  },
  {
    name: 'Optical Vertical',
    status: 'ready',
    detail:
      'Prescription capture, measurements, lab workflows, ready-for-pickup tracking, and after-sales service.',
  },
  {
    name: 'Infrastructure Adapters',
    status: 'scaffolded',
    detail:
      'PostgreSQL through Prisma, request middleware, R2 worker storage boundaries, notifications, and observability.',
  },
] as const

export const roadmapPhases = [
  {
    phase: 'Phase 0',
    title: 'Foundations',
    focus: 'Tenancy, auth, RBAC, app shell, observability, and audit logging.',
  },
  {
    phase: 'Phase 1',
    title: 'Retail Core',
    focus: 'Catalog, inventory, stock movements, POS, payments, and reporting.',
  },
  {
    phase: 'Phase 2',
    title: 'Optical Vertical',
    focus: 'Prescription records, frame/lens configuration, lab workflow, pickup, and service events.',
  },
  {
    phase: 'Phase 3',
    title: 'Hardening',
    focus: 'Advanced reporting, integrations, async workflows, and second-vertical readiness.',
  },
] as const

export const opticalFlow = [
  'Customer search or registration',
  'Prescription intake or selection',
  'Frame and lens configuration',
  'Measurement validation and quote generation',
  'Order confirmation with deposit tracking',
  'Lab fulfillment and pickup notification',
  'Collection, follow-up service, or remake handling',
] as const

export const reportingSlices = [
  'Daily sales and revenue by branch',
  'Pending orders and unpaid balances',
  'Stock health, movements, and variance',
  'Ready-for-pickup and fulfillment aging',
  'Sales by staff member and branch performance',
] as const

export const environmentChecklist = [
  {
    name: 'DATABASE_URL',
    purpose: 'Local PostgreSQL connection string for Prisma and transactional services.',
  },
  {
    name: 'SESSION_SECRET',
    purpose: 'Secure cookie/session signing secret for future auth flows.',
  },
  {
    name: 'REDIS_URL',
    purpose: 'Queue, cache, and rate-limit coordination once async flows are activated.',
  },
  {
    name: 'R2_WORKER_URL',
    purpose: 'Base URL for your existing R2 Worker that handles document storage requests.',
  },
  {
    name: 'R2_WORKER_AUTH_SECRET',
    purpose: 'Bearer token or shared secret used by the app to authenticate against the R2 Worker.',
  },
] as const

export const riskRegister = [
  {
    title: 'TanStack Start is still RC',
    mitigation: 'Pin framework versions, keep framework-specific logic at the app edge, and validate upgrades early.',
  },
  {
    title: 'Vertical leakage into shared modules',
    mitigation: 'Keep shared contracts generic and register optical specifics through explicit vertical modules.',
  },
  {
    title: 'Multi-tenant authorization regressions',
    mitigation: 'Centralize tenant scope checks and cover them with server-side tests.',
  },
] as const

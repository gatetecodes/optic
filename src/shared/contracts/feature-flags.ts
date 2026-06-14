export const featureFlagCatalog = [
  'audit-log',
  'ready-order-notifications',
  'lightweight-appointments',
  'support-impersonation',
  'branch-price-overrides',
  'async-report-exports',
] as const

export type FeatureFlagKey = (typeof featureFlagCatalog)[number]

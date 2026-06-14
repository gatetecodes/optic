import { z } from 'zod'

import { featureFlagCatalog } from '#/shared/contracts/feature-flags'
import { verticalModuleCatalog } from '#/shared/contracts/workflows'

export const bootstrapTenantInputSchema = z.object({
  tenantName: z.string().trim().min(2).max(120),
  branchName: z.string().trim().min(2).max(120),
  currencyCode: z.string().trim().length(3).transform((value) => value.toUpperCase()),
  timezone: z.string().trim().min(2),
  verticals: z.array(z.enum(verticalModuleCatalog)).min(1),
})

export type BootstrapTenantInput = z.infer<typeof bootstrapTenantInputSchema>

export function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function planTenantBootstrap(input: BootstrapTenantInput) {
  const tenantSlug = slugify(input.tenantName)
  const branchCode = `${slugify(input.branchName).slice(0, 3).toUpperCase()}-01`

  return {
    tenantSlug,
    branchCode,
    enabledModules: [...new Set(input.verticals)],
    recommendedFlags: featureFlagCatalog.filter((flag) =>
      ['audit-log', 'ready-order-notifications', 'lightweight-appointments'].includes(flag),
    ),
    setupChecklist: [
      'Create tenant, branch, and initial owner membership in one transaction.',
      'Seed RBAC roles and permissions before staff invitations go live.',
      'Configure receipt numbering, R2 worker storage credentials, and message templates.',
      'Run the initial product import for frames, lenses, and accessories.',
    ],
  }
}

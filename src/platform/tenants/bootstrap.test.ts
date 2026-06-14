import { describe, expect, it } from 'vitest'

import { planTenantBootstrap, slugify } from '#/platform/tenants/bootstrap'

describe('tenant bootstrap helpers', () => {
  it('creates stable slugs', () => {
    expect(slugify('Luma Optical Ltd')).toBe('luma-optical-ltd')
  })

  it('builds a deterministic bootstrap plan', () => {
    const plan = planTenantBootstrap({
      tenantName: 'Luma Optical',
      branchName: 'Kigali City',
      currencyCode: 'rwf',
      timezone: 'Africa/Kigali',
      verticals: ['optical', 'optical'],
    })

    expect(plan.tenantSlug).toBe('luma-optical')
    expect(plan.branchCode).toBe('KIG-01')
    expect(plan.enabledModules).toEqual(['optical'])
    expect(plan.recommendedFlags.length).toBeGreaterThan(0)
  })
})

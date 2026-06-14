import { describe, expect, it } from 'vitest'
import type { AuthorizationSnapshot } from '#/platform/auth/authorization'

import {
  canAccessBranch,
  canAccessTenant,
  hasEveryPermission,
  hasPermission,
} from '#/platform/auth/authorization'

const snapshot: AuthorizationSnapshot = {
  actorId: 'user-1',
  isPlatformAdmin: false,
  tenantId: 'tenant-a',
  branchIds: ['branch-1', 'branch-2'],
  permissions: ['sales.checkout', 'inventory.adjust', 'optical.lab.manage'],
}

describe('authorization helpers', () => {
  it('detects individual permissions', () => {
    expect(hasPermission(snapshot, 'sales.checkout')).toBe(true)
    expect(hasPermission(snapshot, 'reporting.view')).toBe(false)
  })

  it('validates multi-permission requirements', () => {
    expect(hasEveryPermission(snapshot, ['sales.checkout', 'inventory.adjust'])).toBe(true)
    expect(hasEveryPermission(snapshot, ['sales.checkout', 'audit.view'])).toBe(false)
  })

  it('enforces tenant and branch scoping', () => {
    expect(canAccessTenant(snapshot, 'tenant-a')).toBe(true)
    expect(canAccessTenant(snapshot, 'tenant-b')).toBe(false)
    expect(canAccessBranch(snapshot, 'tenant-a', 'branch-2')).toBe(true)
    expect(canAccessBranch(snapshot, 'tenant-a', 'branch-9')).toBe(false)
  })
})

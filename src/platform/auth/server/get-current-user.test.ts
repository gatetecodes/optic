import { describe, expect, it } from 'vitest'

import { mapCurrentUser } from '#/platform/auth/server/get-current-user'

describe('current user mapping', () => {
  it('prefers the platform role label when the user is a platform admin', () => {
    expect(
      mapCurrentUser({
        displayName: 'Code Safari',
        email: 'code@example.com',
        status: 'ACTIVE',
        memberships: [
          {
            role: {
              label: 'Tenant Admin',
              permissions: [{ permission: { key: 'tenant.manage' } }],
            },
            tenant: { name: 'Luma Optical' },
            branch: { name: 'Kigali City Branch' },
          },
        ],
        platformAssignments: [{ role: { label: 'Platform Admin' } }],
      }),
    ).toEqual({
      displayName: 'Code Safari',
      email: 'code@example.com',
      initials: 'CS',
      roleLabel: 'Platform Admin',
      tenantName: 'Luma Optical',
      branchName: 'Kigali City Branch',
      isPlatformAdmin: true,
      permissions: [],
    })
  })

  it('falls back to the active membership role for retail users', () => {
    expect(
      mapCurrentUser({
        displayName: 'Aline Uwase',
        email: 'aline@example.com',
        status: 'ACTIVE',
        memberships: [
          {
            role: {
              label: 'Staff',
              permissions: [
                { permission: { key: 'sales.checkout' } },
                { permission: { key: 'customer.manage' } },
              ],
            },
            tenant: { name: 'Luma Optical' },
            branch: { name: 'Remera' },
          },
        ],
        platformAssignments: [],
      }),
    ).toMatchObject({
      roleLabel: 'Staff',
      tenantName: 'Luma Optical',
      branchName: 'Remera',
      isPlatformAdmin: false,
      permissions: ['sales.checkout', 'customer.manage'],
    })
  })

  it('returns null for suspended users', () => {
    expect(
      mapCurrentUser({
        displayName: 'Blocked User',
        email: 'blocked@example.com',
        status: 'SUSPENDED',
        memberships: [],
        platformAssignments: [],
      }),
    ).toBeNull()
  })
})

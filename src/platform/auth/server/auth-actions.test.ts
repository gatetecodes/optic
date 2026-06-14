import { describe, expect, it } from 'vitest'

import { buildPostSignInRedirect } from '#/platform/auth/server/auth-actions'

describe('post sign-in redirects', () => {
  it('sends platform admins to the platform surface', () => {
    expect(
      buildPostSignInRedirect({
        preferredTenantId: null,
        preferredBranchId: null,
        memberships: [],
        platformAssignments: [{ id: 'platform-role' }],
      }),
    ).toBe('/platform')
  })

  it('sends tenant users with memberships to the retail dashboard', () => {
    expect(
      buildPostSignInRedirect({
        preferredTenantId: 'tenant-1',
        preferredBranchId: 'branch-1',
        memberships: [
          {
            tenant: { slug: 'luma-optical' },
            branchId: 'branch-1',
          },
        ],
        platformAssignments: [],
      }),
    ).toBe('/dashboard')
  })

  it('falls back to the home route when the user has no memberships yet', () => {
    expect(
      buildPostSignInRedirect({
        preferredTenantId: null,
        preferredBranchId: null,
        memberships: [],
        platformAssignments: [],
      }),
    ).toBe('/')
  })
})

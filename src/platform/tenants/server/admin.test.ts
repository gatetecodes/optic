import { describe, expect, it } from 'vitest'

import { validateInvitationToken } from '#/platform/tenants/server/admin'

describe('invitation token validation', () => {
  it('accepts pending non-expired invitations', () => {
    expect(
      validateInvitationToken({
        status: 'PENDING',
        expiresAt: new Date(Date.now() + 60_000),
      }),
    ).toEqual({
      valid: true,
      reason: null,
    })
  })

  it('rejects expired invitations', () => {
    expect(
      validateInvitationToken({
        status: 'PENDING',
        expiresAt: new Date(Date.now() - 60_000),
      }),
    ).toEqual({
      valid: false,
      reason: 'This invitation has expired.',
    })
  })
})

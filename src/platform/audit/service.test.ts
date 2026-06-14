import { describe, expect, it } from 'vitest'

import { buildAuditPayload } from '#/platform/audit/service'

describe('audit payload generation', () => {
  it('normalizes append-only audit payloads for Prisma writes', () => {
    const payload = buildAuditPayload({
      eventType: 'TENANT_CREATED',
      entityType: 'tenant',
      entityId: 'tenant-1',
      actorId: 'user-1',
      tenantId: 'tenant-1',
      correlationId: 'corr-1',
      afterSnapshot: {
        slug: 'luma-optical',
      },
    })

    expect(payload).toMatchObject({
      eventType: 'TENANT_CREATED',
      entityType: 'tenant',
      entityId: 'tenant-1',
      actorId: 'user-1',
      tenantId: 'tenant-1',
      correlationId: 'corr-1',
    })
  })
})

import { Prisma } from '@prisma/client'
import type { AuditEventType } from '@prisma/client'

import { prisma } from '#/infrastructure/db/client'
import type { AuditPayload } from '#/platform/auth/types'

function normalizeJson(
  value: Record<string, unknown> | null | undefined,
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
  if (value === undefined) {
    return undefined
  }

  if (value === null) {
    return Prisma.JsonNull
  }

  return value as Prisma.InputJsonValue
}

export function buildAuditPayload(
  payload: AuditPayload,
): Prisma.AuditEventUncheckedCreateInput {
  return {
    eventType: payload.eventType as AuditEventType,
    entityType: payload.entityType,
    entityId: payload.entityId,
    actorId: payload.actorId,
    tenantId: payload.tenantId,
    branchId: payload.branchId,
    correlationId: payload.correlationId,
    beforeSnapshot: normalizeJson(payload.beforeSnapshot),
    afterSnapshot: normalizeJson(payload.afterSnapshot),
    metadata: normalizeJson(payload.metadata),
  }
}

export async function appendAuditEvent(payload: AuditPayload) {
  return prisma.auditEvent.create({
    data: buildAuditPayload(payload),
  })
}

import type { Prisma } from '@prisma/client'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { buildAuditPayload } from '#/platform/audit/service'
import { authorizeAction } from '#/platform/auth/authorize'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

const LAB_STATUSES = [
  'AWAITING_STOCK',
  'IN_LAB',
  'QUALITY_CHECK',
  'READY_FOR_PICKUP',
  'REMAKE_IN_PROGRESS',
  'DELIVERED',
] as const

const updateStageInput = z.object({
  id: z.string(),
  status: z.enum(LAB_STATUSES),
})

const assignTechnicianInput = z.object({
  id: z.string(),
  assignedToId: z.string().optional().nullable(),
  technicianName: z.string().trim().optional().nullable(),
})

const setDueDateInput = z.object({
  id: z.string(),
  dueAt: z.string().min(1),
})

const setVendorModeInput = z.object({
  id: z.string(),
  vendorMode: z.enum(['IN_HOUSE', 'OUTSOURCED']),
  externalVendorRef: z.string().trim().optional().nullable(),
})

const remakeInput = z.object({
  labWorkOrderId: z.string(),
  rootCause: z.string().trim().min(3),
  dueAt: z.string().optional().nullable(),
})

async function resolveScopedLabOrder(scope: Awaited<ReturnType<typeof authorizeAction>>, id: string) {
  return prisma.labWorkOrder.findFirst({
    where: {
      id,
      tenantId: scope.tenantId,
      ...(scope.branchIds.length ? { branchId: { in: scope.branchIds } } : {}),
    },
    select: {
      id: true,
      tenantId: true,
      branchId: true,
      salesOrderId: true,
      metadata: true,
      isRemake: true,
      salesOrder: {
        select: {
          id: true,
          orderNumber: true,
          customerId: true,
          customer: {
            select: {
              firstName: true,
              lastName: true,
              phone: true,
              email: true,
            },
          },
        },
      },
    },
  })
}

function mergeMetadata(
  current: Prisma.JsonValue | null,
  patch: Record<string, unknown>,
): Prisma.InputJsonValue {
  return {
    ...((current ?? {}) as Record<string, unknown>),
    ...patch,
  } as Prisma.InputJsonValue
}

async function queueReadyForPickupNotification(tx: Prisma.TransactionClient, input: {
  tenantId: string
  branchId: string
  customerId: string
  orderId: string
  triggeredById?: string
  recipient: string
}) {
  await tx.notification.create({
    data: {
      tenantId: input.tenantId,
      branchId: input.branchId,
      customerId: input.customerId,
      orderId: input.orderId,
      triggeredById: input.triggeredById ?? null,
      channel: 'SMS',
      templateKey: 'optical.ready_for_pickup',
      recipient: input.recipient,
      status: 'PENDING',
      payload: {
        orderId: input.orderId,
        customerId: input.customerId,
      },
    },
  })
}

async function transitionLabStage(
  context: { session: { userId: string } | null; correlationId: string },
  scope: Awaited<ReturnType<typeof authorizeAction>>,
  id: string,
  status: (typeof LAB_STATUSES)[number],
) {
  const labOrder = await resolveScopedLabOrder(scope, id)

  if (!labOrder) {
    throw new Error('Lab order not found.')
  }

  return prisma.$transaction(async (tx) => {
    await tx.labWorkOrder.update({
      where: { id: labOrder.id },
      data: {
        status,
        readyAt: status === 'READY_FOR_PICKUP' ? new Date() : undefined,
      },
    })

    if (status === 'READY_FOR_PICKUP') {
      await tx.salesOrder.update({
        where: { id: labOrder.salesOrder.id },
        data: { status: 'READY' },
      })

      await queueReadyForPickupNotification(tx, {
        tenantId: labOrder.tenantId,
        branchId: labOrder.branchId,
        customerId: labOrder.salesOrder.customerId,
        orderId: labOrder.salesOrder.id,
        triggeredById: context.session?.userId,
        recipient: labOrder.salesOrder.customer.phone ?? labOrder.salesOrder.customer.email ?? labOrder.salesOrder.orderNumber,
      })

      await tx.auditEvent.create({
        data: buildAuditPayload({
          eventType: 'LAB_READY',
          entityType: 'lab_work_order',
          entityId: labOrder.id,
          actorId: context.session?.userId,
          tenantId: labOrder.tenantId,
          branchId: labOrder.branchId,
          correlationId: context.correlationId,
          metadata: {
            salesOrderId: labOrder.salesOrder.id,
            orderNumber: labOrder.salesOrder.orderNumber,
          },
        }),
      })
    }

    if (status === 'DELIVERED') {
      await tx.salesOrder.update({
        where: { id: labOrder.salesOrder.id },
        data: {
          status: 'COLLECTED',
          collectedAt: new Date(),
        },
      })

      await tx.serviceEvent.create({
        data: {
          tenantId: labOrder.tenantId,
          branchId: labOrder.branchId,
          customerId: labOrder.salesOrder.customerId,
          salesOrderId: labOrder.salesOrder.id,
          actorId: context.session?.userId ?? null,
          eventType: 'FOLLOW_UP',
          outcome: 'pickup_completed',
          notes: `Order ${labOrder.salesOrder.orderNumber} handed over to customer.`,
        },
      })

      await tx.auditEvent.create({
        data: buildAuditPayload({
          eventType: 'LAB_DELIVERED',
          entityType: 'lab_work_order',
          entityId: labOrder.id,
          actorId: context.session?.userId,
          tenantId: labOrder.tenantId,
          branchId: labOrder.branchId,
          correlationId: context.correlationId,
          metadata: {
            salesOrderId: labOrder.salesOrder.id,
            orderNumber: labOrder.salesOrder.orderNumber,
          },
        }),
      })
    }

    return { id, status }
  })
}

export const updateLabStage = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => updateStageInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'optical.lab.manage')
    return transitionLabStage(context, scope, data.id, data.status)
  })

export const assignLabTechnician = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => assignTechnicianInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'optical.lab.manage')
    const labOrder = await resolveScopedLabOrder(scope, data.id)
    if (!labOrder) throw new Error('Lab order not found.')

    await prisma.labWorkOrder.update({
      where: { id: labOrder.id },
      data: {
        assignedToId: data.assignedToId ?? null,
        metadata: mergeMetadata(labOrder.metadata, {
          technician: data.technicianName ?? null,
        }),
      },
    })

    return { ok: true }
  })

export const setLabDueDate = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => setDueDateInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'optical.lab.manage')
    const labOrder = await resolveScopedLabOrder(scope, data.id)
    if (!labOrder) throw new Error('Lab order not found.')

    await prisma.labWorkOrder.update({
      where: { id: labOrder.id },
      data: { dueAt: new Date(data.dueAt) },
    })

    return { ok: true }
  })

export const setLabVendorMode = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => setVendorModeInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'optical.lab.manage')
    const labOrder = await resolveScopedLabOrder(scope, data.id)
    if (!labOrder) throw new Error('Lab order not found.')

    await prisma.labWorkOrder.update({
      where: { id: labOrder.id },
      data: {
        externalVendorRef: data.externalVendorRef ?? null,
        metadata: mergeMetadata(labOrder.metadata, {
          vendorMode: data.vendorMode,
        }),
      },
    })

    return { ok: true }
  })

export const markLabReady = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => z.object({ id: z.string() }).parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'optical.lab.manage')
    return transitionLabStage(context, scope, data.id, 'READY_FOR_PICKUP')
  })

export const markLabDelivered = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => z.object({ id: z.string() }).parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'optical.lab.manage')
    return transitionLabStage(context, scope, data.id, 'DELIVERED')
  })

export const createRemakeLabOrder = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => remakeInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'optical.lab.manage')
    const labOrder = await resolveScopedLabOrder(scope, data.labWorkOrderId)
    if (!labOrder) throw new Error('Lab order not found.')

    return prisma.$transaction(async (tx) => {
      const remake = await tx.labWorkOrder.create({
        data: {
          tenantId: labOrder.tenantId,
          branchId: labOrder.branchId,
          salesOrderId: labOrder.salesOrder.id,
          createdById: context.session?.userId ?? null,
          parentLabWorkOrderId: labOrder.id,
          isRemake: true,
          rootCause: data.rootCause,
          status: 'REMAKE_IN_PROGRESS',
          dueAt: data.dueAt ? new Date(data.dueAt) : null,
          metadata: mergeMetadata(labOrder.metadata, {
            remakeOf: labOrder.id,
            rootCause: data.rootCause,
          }),
        },
        select: { id: true },
      })

      await tx.auditEvent.create({
        data: buildAuditPayload({
          eventType: 'LAB_REMAKE_CREATED',
          entityType: 'lab_work_order',
          entityId: remake.id,
          actorId: context.session?.userId,
          tenantId: labOrder.tenantId,
          branchId: labOrder.branchId,
          correlationId: context.correlationId,
          metadata: {
            salesOrderId: labOrder.salesOrder.id,
            parentLabWorkOrderId: labOrder.id,
            rootCause: data.rootCause,
          },
        }),
      })

      return { id: remake.id }
    })
  })

export interface LabTechnicianRow {
  id: string
  displayName: string
}

export const listLabTechnicians = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }): Promise<LabTechnicianRow[]> => {
    const scope = await resolveDataScope(context)
    if (!scope) return []

    const memberships = await prisma.staffMembership.findMany({
      where: {
        tenantId: scope.tenantId,
        status: 'ACTIVE',
        role: {
          permissions: {
            some: {
              permission: { key: 'optical.lab.manage' },
            },
          },
        },
      },
      select: {
        user: { select: { id: true, displayName: true } },
      },
    })

    return memberships.map((m: { user: { id: string; displayName: string } }) => ({
      id: m.user.id,
      displayName: m.user.displayName,
    }))
  })

const createLabWorkOrderInput = z.object({
  orderNumber: z.string().trim().min(1),
  frame: z.string().trim().optional(),
  lensType: z.string().trim().optional(),
  dueAt: z.string().optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
  assignedToId: z.string().optional().nullable(),
  technicianName: z.string().trim().optional().nullable(),
})

export const createLabWorkOrder = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => createLabWorkOrderInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'optical.lab.manage')
    if (!scope.branchId) {
      throw new Error('A branch context is required to create lab orders.')
    }

    const salesOrder = await prisma.salesOrder.findFirst({
      where: { orderNumber: data.orderNumber, tenantId: scope.tenantId },
      select: { id: true, orderNumber: true },
    })

    if (!salesOrder) {
      throw new Error(`Order "${data.orderNumber}" not found.`)
    }

    const existing = await prisma.labWorkOrder.findFirst({
      where: {
        tenantId: scope.tenantId,
        salesOrderId: salesOrder.id,
        parentLabWorkOrderId: null,
        isRemake: false,
      },
      select: { id: true },
    })

    if (existing) {
      throw new Error(`A lab order already exists for order ${data.orderNumber}.`)
    }

    return prisma.$transaction(async (tx) => {
      const labOrder = await tx.labWorkOrder.create({
        data: {
          tenantId: scope.tenantId,
          branchId: scope.branchId!,
          salesOrderId: salesOrder.id,
          createdById: context.session?.userId ?? null,
          assignedToId: data.assignedToId ?? null,
          dueAt: data.dueAt ? new Date(data.dueAt) : null,
          status: 'AWAITING_STOCK',
          metadata: {
            frame: data.frame ?? null,
            lensType: data.lensType ?? null,
            technician: data.technicianName ?? null,
            vendorMode: 'IN_HOUSE',
            notes: data.notes ?? null,
          },
        },
        select: { id: true },
      })

      await tx.auditEvent.create({
        data: buildAuditPayload({
          eventType: 'LAB_ORDER_CREATED',
          entityType: 'lab_work_order',
          entityId: labOrder.id,
          actorId: context.session?.userId,
          tenantId: scope.tenantId,
          branchId: scope.branchId!,
          correlationId: context.correlationId,
          metadata: {
            salesOrderId: salesOrder.id,
            orderNumber: salesOrder.orderNumber,
            manual: true,
          },
        }),
      })

      return { id: labOrder.id }
    })
  })

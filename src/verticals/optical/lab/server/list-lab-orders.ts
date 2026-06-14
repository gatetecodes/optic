import { createServerFn } from '@tanstack/react-start'
import type { LabFulfillmentStatus } from '@prisma/client'

import { prisma } from '#/infrastructure/db/client'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

/** Lab fulfillment stages in workflow order — drives the tracker columns. */
export const LAB_STAGES: { key: LabFulfillmentStatus; label: string }[] = [
  { key: 'AWAITING_STOCK', label: 'Awaiting Stock' },
  { key: 'IN_LAB', label: 'In Lab' },
  { key: 'QUALITY_CHECK', label: 'Quality Check' },
  { key: 'READY_FOR_PICKUP', label: 'Ready for Pickup' },
  { key: 'REMAKE_IN_PROGRESS', label: 'Remake' },
  { key: 'DELIVERED', label: 'Delivered' },
]

export type LabPriority = 'urgent' | 'rush' | 'normal'

export interface LabOrderItem {
  id: string
  orderRef: string
  patient: string
  frame: string
  lensType: string
  status: LabFulfillmentStatus
  priority: LabPriority
  dueDate: string | null
  daysLeft: number | null
  technician: string | null
}

function daysFromNow(date: Date | null): number | null {
  if (!date) return null
  const ms = date.getTime() - Date.now()
  return Math.ceil(ms / (1000 * 60 * 60 * 24))
}

function priorityFor(daysLeft: number | null, status: LabFulfillmentStatus): LabPriority {
  if (status === 'DELIVERED') return 'normal'
  if (daysLeft === null) return 'normal'
  if (daysLeft <= 0) return 'urgent'
  if (daysLeft <= 2) return 'rush'
  return 'normal'
}

export const listLabOrders = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }): Promise<LabOrderItem[]> => {
    const scope = await resolveDataScope(context)
    if (!scope) return []

    const orders = await prisma.labWorkOrder.findMany({
      where: {
        tenantId: scope.tenantId,
        ...(scope.branchIds.length ? { branchId: { in: scope.branchIds } } : {}),
      },
      orderBy: { dueAt: 'asc' },
      select: {
        id: true,
        status: true,
        dueAt: true,
        metadata: true,
        salesOrder: {
          select: {
            orderNumber: true,
            customer: { select: { firstName: true, lastName: true } },
          },
        },
      },
    })

    return orders.map((order) => {
      const metadata = (order.metadata ?? {}) as { frame?: string; lensType?: string; technician?: string }
      const daysLeft = daysFromNow(order.dueAt)
      const customer = order.salesOrder.customer
      return {
        id: order.id,
        orderRef: order.salesOrder.orderNumber,
        patient: `${customer.firstName} ${customer.lastName}`,
        frame: metadata.frame ?? '—',
        lensType: metadata.lensType ?? '—',
        status: order.status,
        priority: priorityFor(daysLeft, order.status),
        dueDate: order.dueAt?.toISOString() ?? null,
        daysLeft,
        technician: metadata.technician ?? null,
      }
    })
  })

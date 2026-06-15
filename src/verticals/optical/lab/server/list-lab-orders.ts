import { createServerFn } from '@tanstack/react-start'
import type { LabFulfillmentStatus } from '@prisma/client'
import { z } from 'zod'

import { labTrackerQuerySchema } from '#/features/lab-tracker/query-schema'
import { prisma } from '#/infrastructure/db/client'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'
import {
  includesSearchValue,
  normalizeSearchTerm,
  paginateArray,
} from '#/shared/lib/list-query'
import type { PaginatedListResult } from '#/shared/lib/list-query'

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

export interface LabOrderListResult extends PaginatedListResult<LabOrderItem> {}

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
  .validator((input: unknown) => labTrackerQuerySchema.parse(input))
  .handler(async ({ context, data }): Promise<LabOrderListResult> => {
    const scope = await resolveDataScope(context)
    if (!scope) {
      return {
        rows: [],
        total: 0,
        page: data.page,
        pageSize: data.pageSize,
      }
    }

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

    const rows = orders.map((order) => {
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

    const search = normalizeSearchTerm(data.search)
    const filteredRows = rows.filter((row) => {
      const matchesSearch = includesSearchValue(
        [row.orderRef, row.patient, row.frame, row.lensType, row.technician],
        search,
      )
      const matchesStatus = data.status === 'all' || row.status === data.status
      const matchesPriority = data.priority === 'all' || row.priority === data.priority
      const matchesDue =
        data.due === 'all' ||
        (data.due === 'overdue' ? (row.daysLeft ?? 1) < 0 : (row.daysLeft ?? 99) <= 2)

      return matchesSearch && matchesStatus && matchesPriority && matchesDue
    })

    const sortedRows = [...filteredRows].sort((left, right) => {
      const direction = data.sortDirection === 'desc' ? -1 : 1

      switch (data.sortBy) {
        case 'patient':
          return left.patient.localeCompare(right.patient) * direction
        case 'priority':
          return left.priority.localeCompare(right.priority) * direction
        case 'dueDate':
        default:
          return (new Date(left.dueDate ?? 0).getTime() - new Date(right.dueDate ?? 0).getTime()) * direction
      }
    })

    return paginateArray(sortedRows, data.page, data.pageSize)
  })

interface PrescriptionSummary {
  od_sph: string
  od_cyl: string
  od_axis: string
  od_add: string
  os_sph: string
  os_cyl: string
  os_axis: string
  os_add: string
}

export interface LabOrderDetail {
  id: string
  orderRef: string
  salesOrderId: string
  patient: string
  frame: string
  lensType: string
  status: LabFulfillmentStatus
  priority: LabPriority
  dueDate: string | null
  daysLeft: number | null
  technician: string | null
  assignedToId: string | null
  externalVendorRef: string | null
  vendorMode: 'IN_HOUSE' | 'OUTSOURCED'
  notes: string | null
  isRemake: boolean
  rootCause: string | null
  remakes: Array<{ id: string; status: LabFulfillmentStatus; rootCause: string | null; createdAt: string }>
  prescription: PrescriptionSummary | null
}

function rxField(eye: unknown, key: string): string {
  const value = (eye ?? {}) as Record<string, unknown>
  const field = value[key]
  if (field === undefined || field === null) return '—'
  return typeof field === 'string' || typeof field === 'number' ? String(field) : '—'
}

function extractPrescriptionSummary(rightEye: unknown, leftEye: unknown): PrescriptionSummary {
  return {
    od_sph: rxField(rightEye, 'sph'),
    od_cyl: rxField(rightEye, 'cyl'),
    od_axis: rxField(rightEye, 'axis'),
    od_add: rxField(rightEye, 'add'),
    os_sph: rxField(leftEye, 'sph'),
    os_cyl: rxField(leftEye, 'cyl'),
    os_axis: rxField(leftEye, 'axis'),
    os_add: rxField(leftEye, 'add'),
  }
}

export const getLabOrderDetail = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => z.object({ id: z.string() }).parse(input))
  .handler(async ({ context, data }): Promise<LabOrderDetail | null> => {
    const scope = await resolveDataScope(context)
    if (!scope) return null

    const order = await prisma.labWorkOrder.findFirst({
      where: {
        id: data.id,
        tenantId: scope.tenantId,
        ...(scope.branchIds.length ? { branchId: { in: scope.branchIds } } : {}),
      },
      select: {
        id: true,
        status: true,
        dueAt: true,
        assignedToId: true,
        externalVendorRef: true,
        rootCause: true,
        isRemake: true,
        metadata: true,
        salesOrder: {
          select: {
            id: true,
            orderNumber: true,
            customer: { select: { firstName: true, lastName: true } },
            lines: {
              where: { lineGroupKey: { not: null }, prescriptionId: { not: null } },
              take: 1,
              select: {
                prescription: { select: { rightEye: true, leftEye: true } },
              },
            },
          },
        },
        remakes: {
          select: { id: true, status: true, rootCause: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!order) return null

    const meta = (order.metadata ?? {}) as {
      frame?: string
      lensType?: string
      technician?: string
      vendorMode?: string
      notes?: string
    }
    const daysLeft = daysFromNow(order.dueAt)
    const customer = order.salesOrder.customer
    const rxLine = order.salesOrder.lines[0]?.prescription ?? null
    const prescription = rxLine ? extractPrescriptionSummary(rxLine.rightEye, rxLine.leftEye) : null

    return {
      id: order.id,
      orderRef: order.salesOrder.orderNumber,
      salesOrderId: order.salesOrder.id,
      patient: `${customer.firstName} ${customer.lastName}`,
      frame: meta.frame ?? '—',
      lensType: meta.lensType ?? '—',
      status: order.status,
      priority: priorityFor(daysLeft, order.status),
      dueDate: order.dueAt?.toISOString() ?? null,
      daysLeft,
      technician: meta.technician ?? null,
      assignedToId: order.assignedToId ?? null,
      externalVendorRef: order.externalVendorRef ?? null,
      vendorMode: meta.vendorMode === 'OUTSOURCED' ? 'OUTSOURCED' : 'IN_HOUSE',
      notes: meta.notes ?? null,
      isRemake: order.isRemake,
      rootCause: order.rootCause ?? null,
      remakes: order.remakes.map((r) => ({
        id: r.id,
        status: r.status,
        rootCause: r.rootCause ?? null,
        createdAt: r.createdAt.toISOString(),
      })),
      prescription,
    }
  })

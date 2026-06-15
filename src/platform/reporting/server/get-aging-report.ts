import { createServerFn } from '@tanstack/react-start'

import { prisma } from '#/infrastructure/db/client'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

export interface AgingBucket {
  label: string
  minDays: number
  maxDays: number | null
  count: number
  totalBalance: number
  orders: AgingOrderRow[]
}

export interface AgingOrderRow {
  id: string
  orderNumber: string
  customerName: string
  branchName: string
  totalAmount: number
  balanceAmount: number
  ageDays: number
  status: string
  confirmedAt: string | null
  createdAt: string
}

export interface AgingReportData {
  generatedAt: string
  tenantName: string
  currency: string
  totalPendingOrders: number
  totalOutstandingBalance: number
  buckets: AgingBucket[]
}

const BUCKETS: { label: string; min: number; max: number | null }[] = [
  { label: '0–7 days', min: 0, max: 7 },
  { label: '8–30 days', min: 8, max: 30 },
  { label: '31–90 days', min: 31, max: 90 },
  { label: '91+ days', min: 91, max: null },
]

const PENDING_STATUSES = ['CONFIRMED', 'IN_FULFILLMENT', 'READY'] as const

export function agingBucketLabel(ageDays: number): string {
  for (const bucket of BUCKETS) {
    if (ageDays >= bucket.min && (bucket.max === null || ageDays <= bucket.max)) {
      return bucket.label
    }
  }
  return BUCKETS.at(-1)?.label ?? '91+ days'
}

export const getAgingReport = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }): Promise<AgingReportData> => {
    const scope = await resolveDataScope(context)
    if (!scope) {
      return {
        generatedAt: new Date().toISOString(),
        tenantName: '',
        currency: 'RWF',
        totalPendingOrders: 0,
        totalOutstandingBalance: 0,
        buckets: BUCKETS.map((b) => ({
          label: b.label,
          minDays: b.min,
          maxDays: b.max,
          count: 0,
          totalBalance: 0,
          orders: [] as AgingOrderRow[],
        })),
      }
    }

    const branchFilter = scope.branchIds.length ? { branchId: { in: scope.branchIds } } : {}

    const orders = await prisma.salesOrder.findMany({
      where: {
        tenantId: scope.tenantId,
        ...branchFilter,
        status: { in: [...PENDING_STATUSES] },
        balanceAmount: { gt: 0 },
      },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        balanceAmount: true,
        confirmedAt: true,
        createdAt: true,
        customer: { select: { firstName: true, lastName: true } },
        branch: { select: { name: true } },
      },
    })

    const tenantInfo = await prisma.tenant.findUnique({
      where: { id: scope.tenantId },
      select: { name: true },
    })

    const now = Date.now()
    const MS_PER_DAY = 1000 * 60 * 60 * 24

    // Build bucket map
    const buckets: AgingBucket[] = BUCKETS.map((b) => ({
      label: b.label,
      minDays: b.min,
      maxDays: b.max,
      count: 0,
      totalBalance: 0,
      orders: [],
    }))

    let totalOutstandingBalance = 0

    for (const order of orders) {
      const ageDays = Math.floor((now - order.createdAt.getTime()) / MS_PER_DAY)
      const balance = Number(order.balanceAmount)
      totalOutstandingBalance += balance

      const row: AgingOrderRow = {
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: `${order.customer.firstName} ${order.customer.lastName}`,
        branchName: order.branch.name,
        totalAmount: Number(order.totalAmount),
        balanceAmount: balance,
        ageDays,
        status: order.status,
        confirmedAt: order.confirmedAt?.toISOString() ?? null,
        createdAt: order.createdAt.toISOString(),
      }

      const bucket = buckets.find(
        (b) => ageDays >= b.minDays && (b.maxDays === null || ageDays <= b.maxDays),
      )
      if (bucket) {
        bucket.count += 1
        bucket.totalBalance += balance
        bucket.orders.push(row)
      }
    }

    return {
      generatedAt: new Date().toISOString(),
      tenantName: tenantInfo?.name ?? '',
      currency: 'RWF',
      totalPendingOrders: orders.length,
      totalOutstandingBalance,
      buckets,
    }
  })

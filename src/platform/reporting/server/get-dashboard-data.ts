import { createServerFn } from '@tanstack/react-start'
import type { OrderStatus } from '@prisma/client'

import { prisma } from '#/infrastructure/db/client'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

export interface DashboardKpis {
  todaysRevenue: number
  yesterdayRevenue: number
  revenueChangePct: number | null
  activeLabOrders: number
  readyForPickup: number
  lowStockItems: number
  outOfStock: number
  todaysVisits: number
  remainingVisits: number
}

export interface DashboardData {
  hasData: boolean
  currency: string
  kpis: DashboardKpis
  salesData: { day: string; revenue: number; orders: number }[]
  topProducts: { name: string; sales: number; revenue: number }[]
  activity: { id: string; kind: string; text: string; patient: string; time: string }[]
}

const EMPTY: DashboardData = {
  hasData: false,
  currency: 'RWF',
  kpis: {
    todaysRevenue: 0,
    yesterdayRevenue: 0,
    revenueChangePct: null,
    activeLabOrders: 0,
    readyForPickup: 0,
    lowStockItems: 0,
    outOfStock: 0,
    todaysVisits: 0,
    remainingVisits: 0,
  },
  salesData: [],
  topProducts: [],
  activity: [],
}

const DAY_MS = 1000 * 60 * 60 * 24
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function startOfDay(d: Date) {
  const copy = new Date(d)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function relativeTime(date: Date): string {
  const diff = Date.now() - date.getTime()
  const mins = Math.round(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`
  const days = Math.round(hours / 24)
  return `${days} day${days > 1 ? 's' : ''} ago`
}

export function orderActivityText(status: OrderStatus, orderNumber: string): string {
  switch (status) {
    case 'COLLECTED':
      return `Order #${orderNumber} collected by patient`
    case 'READY':
      return `Order #${orderNumber} is ready for pickup`
    case 'IN_FULFILLMENT':
      return `Order #${orderNumber} sent to lab`
    case 'CANCELLED':
      return `Order #${orderNumber} was cancelled`
    case 'REFUNDED':
      return `Order #${orderNumber} was refunded`
    default:
      return `Order #${orderNumber} created`
  }
}

export interface DashboardFilters {
  branchId?: string | null
  dateFrom?: string | null
  dateTo?: string | null
}

export const getDashboardData = createServerFn({ method: 'GET' })
  .validator((data: DashboardFilters) => data)
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context, data: filters = {} }): Promise<DashboardData> => {
    const scope = await resolveDataScope(context)
    if (!scope) return EMPTY

    // Allow filtering to a specific branch (must belong to tenant scope)
    const branchIds =
      filters.branchId && scope.branchIds.includes(filters.branchId)
        ? [filters.branchId]
        : scope.branchIds
    const branchFilter = branchIds.length ? { branchId: { in: branchIds } } : {}

    const today = startOfDay(new Date())
    const yesterday = new Date(today.getTime() - DAY_MS)

    // Date range: default to last 7 days; override with filters if provided
    const dateFrom = filters.dateFrom ? startOfDay(new Date(filters.dateFrom)) : new Date(today.getTime() - 6 * DAY_MS)
    const dateTo = filters.dateTo ? new Date(new Date(filters.dateTo).getTime() + DAY_MS - 1) : new Date(today.getTime() + DAY_MS)
    const weekStart = dateFrom
    const tomorrow = dateTo

    const [
      payments,
      weekOrders,
      activeLabOrders,
      readyForPickup,
      inventory,
      todaysAppointments,
      topLines,
      recentOrders,
    ] = await Promise.all([
      prisma.payment.findMany({
        where: { tenantId: scope.tenantId, ...branchFilter, status: 'CAPTURED', capturedAt: { gte: weekStart } },
        select: { amount: true, capturedAt: true },
      }),
      prisma.salesOrder.findMany({
        where: { tenantId: scope.tenantId, ...branchFilter, createdAt: { gte: weekStart } },
        select: { createdAt: true },
      }),
      prisma.labWorkOrder.count({
        where: { tenantId: scope.tenantId, ...branchFilter, status: { notIn: ['DELIVERED'] } },
      }),
      prisma.labWorkOrder.count({
        where: { tenantId: scope.tenantId, ...branchFilter, status: 'READY_FOR_PICKUP' },
      }),
      prisma.inventoryItem.findMany({
        where: { tenantId: scope.tenantId, ...branchFilter },
        select: { onHandQuantity: true, reorderPoint: true },
      }),
      prisma.appointment.findMany({
        where: { tenantId: scope.tenantId, ...branchFilter, startsAt: { gte: today, lt: tomorrow } },
        select: { startsAt: true },
      }),
      prisma.salesOrderLine.groupBy({
        by: ['productId'],
        where: { tenantId: scope.tenantId, order: { is: { ...branchFilter } } },
        _sum: { quantity: true, totalAmount: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 4,
      }),
      prisma.salesOrder.findMany({
        where: { tenantId: scope.tenantId, ...branchFilter },
        orderBy: { updatedAt: 'desc' },
        take: 7,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          updatedAt: true,
          customer: { select: { firstName: true, lastName: true } },
        },
      }),
    ])

    // 7-day revenue + order buckets
    const buckets = new Map<string, { day: string; revenue: number; orders: number }>()
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(weekStart.getTime() + i * DAY_MS)
      buckets.set(d.toDateString(), { day: WEEKDAYS[d.getDay()], revenue: 0, orders: 0 })
    }
    for (const payment of payments) {
      if (!payment.capturedAt) continue
      const key = startOfDay(payment.capturedAt).toDateString()
      const bucket = buckets.get(key)
      if (bucket) bucket.revenue += Number(payment.amount)
    }
    for (const order of weekOrders) {
      const bucket = buckets.get(startOfDay(order.createdAt).toDateString())
      if (bucket) bucket.orders += 1
    }
    const salesData = [...buckets.values()]

    const todaysRevenue = payments
      .filter((p) => p.capturedAt && startOfDay(p.capturedAt).getTime() === today.getTime())
      .reduce((sum, p) => sum + Number(p.amount), 0)
    const yesterdayRevenue = payments
      .filter((p) => p.capturedAt && startOfDay(p.capturedAt).getTime() === yesterday.getTime())
      .reduce((sum, p) => sum + Number(p.amount), 0)
    const revenueChangePct =
      yesterdayRevenue > 0 ? Math.round(((todaysRevenue - yesterdayRevenue) / yesterdayRevenue) * 1000) / 10 : null

    const lowStockItems = inventory.filter(
      (i) => i.onHandQuantity > 0 && i.reorderPoint !== null && i.onHandQuantity <= i.reorderPoint,
    ).length
    const outOfStock = inventory.filter((i) => i.onHandQuantity <= 0).length

    const remainingVisits = todaysAppointments.filter((a) => a.startsAt.getTime() >= Date.now()).length

    // Top products: resolve names
    const productNames = new Map<string, string>()
    if (topLines.length) {
      const products = await prisma.product.findMany({
        where: { id: { in: topLines.map((l) => l.productId) } },
        select: { id: true, name: true },
      })
      for (const product of products) productNames.set(product.id, product.name)
    }
    const topProducts = topLines.map((line) => ({
      name: productNames.get(line.productId) ?? 'Unknown product',
      sales: line._sum.quantity ?? 0,
      revenue: Number(line._sum.totalAmount ?? 0),
    }))

    const activity = recentOrders.map((order) => ({
      id: order.id,
      kind: order.status,
      text: orderActivityText(order.status, order.orderNumber),
      patient: `${order.customer.firstName} ${order.customer.lastName}`,
      time: relativeTime(order.updatedAt),
    }))

    return {
      hasData: true,
      currency: 'RWF',
      kpis: {
        todaysRevenue,
        yesterdayRevenue,
        revenueChangePct,
        activeLabOrders,
        readyForPickup,
        lowStockItems,
        outOfStock,
        todaysVisits: todaysAppointments.length,
        remainingVisits,
      },
      salesData,
      topProducts,
      activity,
    }
  })

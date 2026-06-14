import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { authorizeAction } from '#/platform/auth/authorize'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

export interface ActiveCashSession {
  id: string
  openingAmount: number
  cashCollected: number
  expectedAmount: number
  openedAt: string
  paymentCount: number
}

export interface ClosedCashSession {
  id: string
  openingAmount: number
  closingAmount: number
  expectedAmount: number
  varianceAmount: number
  openedAt: string
  closedAt: string
}

export function computeSessionVariance(
  openingAmount: number,
  cashCollected: number,
  closingAmount: number,
): { expectedAmount: number; varianceAmount: number } {
  const expectedAmount = openingAmount + cashCollected
  const varianceAmount = Math.round((closingAmount - expectedAmount) * 100) / 100
  return { expectedAmount, varianceAmount }
}

async function loadActiveSession(tenantId: string, branchId: string): Promise<ActiveCashSession | null> {
  const session = await prisma.cashSession.findFirst({
    where: { tenantId, branchId, closedAt: null },
    orderBy: { openedAt: 'desc' },
    select: {
      id: true,
      openingAmount: true,
      openedAt: true,
      payments: { where: { status: 'CAPTURED' }, select: { amount: true } },
    },
  })

  if (!session) return null

  const opening = Number(session.openingAmount)
  const cashCollected = session.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)

  return {
    id: session.id,
    openingAmount: opening,
    cashCollected,
    expectedAmount: opening + cashCollected,
    openedAt: session.openedAt.toISOString(),
    paymentCount: session.payments.length,
  }
}

export const getActiveCashSession = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }): Promise<ActiveCashSession | null> => {
    const scope = await resolveDataScope(context)
    if (!scope?.branchId) return null
    return loadActiveSession(scope.tenantId, scope.branchId)
  })

export const listCashSessions = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }): Promise<ClosedCashSession[]> => {
    const scope = await resolveDataScope(context)
    if (!scope?.branchId) return []

    const sessions = await prisma.cashSession.findMany({
      where: { tenantId: scope.tenantId, branchId: scope.branchId, closedAt: { not: null } },
      orderBy: { closedAt: 'desc' },
      take: 10,
      select: {
        id: true,
        openingAmount: true,
        closingAmount: true,
        varianceAmount: true,
        openedAt: true,
        closedAt: true,
        payments: { where: { status: 'CAPTURED' }, select: { amount: true } },
      },
    })

    return sessions.map((session) => {
      const opening = Number(session.openingAmount)
      const collected = session.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
      return {
        id: session.id,
        openingAmount: opening,
        closingAmount: Number(session.closingAmount ?? 0),
        expectedAmount: opening + collected,
        varianceAmount: Number(session.varianceAmount ?? 0),
        openedAt: session.openedAt.toISOString(),
        closedAt: (session.closedAt ?? session.openedAt).toISOString(),
      }
    })
  })

export const openCashSession = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => z.object({ openingAmount: z.number().nonnegative() }).parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'payments.capture')
    if (!scope.branchId) throw new Error('A branch context is required to open a cash session.')

    const existing = await prisma.cashSession.findFirst({
      where: { tenantId: scope.tenantId, branchId: scope.branchId, closedAt: null },
      select: { id: true },
    })
    if (existing) {
      throw new Error('A cash session is already open for this branch. Close it before opening a new one.')
    }

    const session = await prisma.cashSession.create({
      data: {
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        openedBy: scope.actorId,
        openingAmount: data.openingAmount,
      },
      select: { id: true },
    })

    return { id: session.id }
  })

export const closeCashSession = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) =>
    z.object({ sessionId: z.string().min(1), closingAmount: z.number().nonnegative() }).parse(input),
  )
  .handler(async ({ context, data }): Promise<ClosedCashSession> => {
    const scope = await authorizeAction(context, 'payments.capture')
    if (!scope.branchId) throw new Error('A branch context is required to reconcile a cash session.')
    const { tenantId, branchId } = scope

    return prisma.$transaction(async (tx) => {
      const session = await tx.cashSession.findFirst({
        where: { id: data.sessionId, tenantId, branchId, closedAt: null },
        select: {
          id: true,
          openingAmount: true,
          openedAt: true,
          payments: { where: { status: 'CAPTURED' }, select: { amount: true } },
        },
      })
      if (!session) throw new Error('Open cash session not found.')

      const opening = Number(session.openingAmount)
      const collected = session.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
      const { expectedAmount: expected, varianceAmount: variance } = computeSessionVariance(opening, collected, data.closingAmount)
      const closedAt = new Date()

      await tx.cashSession.update({
        where: { id: session.id },
        data: {
          closedBy: scope.actorId,
          closingAmount: data.closingAmount,
          varianceAmount: variance,
          closedAt,
        },
      })

      return {
        id: session.id,
        openingAmount: opening,
        closingAmount: data.closingAmount,
        expectedAmount: expected,
        varianceAmount: variance,
        openedAt: session.openedAt.toISOString(),
        closedAt: closedAt.toISOString(),
      }
    })
  })

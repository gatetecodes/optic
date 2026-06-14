import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

export interface OrderDocumentLine {
  description: string
  quantity: number
  unitPrice: number
  totalAmount: number
}

export interface OrderDocumentPayment {
  method: string
  status: string
  amount: number
  capturedAt: string | null
}

export interface OrderDocument {
  orderNumber: string
  status: string
  currencyCode: string
  createdAt: string
  confirmedAt: string | null
  subtotal: number
  discount: number
  tax: number
  total: number
  deposit: number
  balance: number
  tenantName: string
  branch: { name: string; code: string; phone: string | null; city: string | null; receiptFooter: string | null }
  customer: { name: string; code: string | null; phone: string | null; email: string | null }
  lines: OrderDocumentLine[]
  payments: OrderDocumentPayment[]
}

export const getOrderDocument = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => z.object({ orderId: z.string().min(1) }).parse(input))
  .handler(async ({ context, data }): Promise<OrderDocument | null> => {
    const scope = await resolveDataScope(context)
    if (!scope) return null

    const order = await prisma.salesOrder.findFirst({
      where: { id: data.orderId, tenantId: scope.tenantId },
      select: {
        orderNumber: true,
        status: true,
        currencyCode: true,
        createdAt: true,
        confirmedAt: true,
        subtotalAmount: true,
        discountAmount: true,
        taxAmount: true,
        totalAmount: true,
        depositAmount: true,
        balanceAmount: true,
        tenant: { select: { name: true } },
        branch: { select: { name: true, code: true, phone: true, city: true, receiptFooter: true } },
        customer: { select: { firstName: true, lastName: true, code: true, phone: true, email: true } },
        lines: { select: { descriptionSnapshot: true, quantity: true, unitPrice: true, totalAmount: true } },
        payments: { select: { method: true, status: true, amount: true, capturedAt: true } },
      },
    })

    if (!order) return null

    return {
      orderNumber: order.orderNumber,
      status: order.status,
      currencyCode: order.currencyCode,
      createdAt: order.createdAt.toISOString(),
      confirmedAt: order.confirmedAt?.toISOString() ?? null,
      subtotal: Number(order.subtotalAmount),
      discount: Number(order.discountAmount),
      tax: Number(order.taxAmount),
      total: Number(order.totalAmount),
      deposit: Number(order.depositAmount),
      balance: Number(order.balanceAmount),
      tenantName: order.tenant.name,
      branch: {
        name: order.branch.name,
        code: order.branch.code,
        phone: order.branch.phone,
        city: order.branch.city,
        receiptFooter: order.branch.receiptFooter,
      },
      customer: {
        name: `${order.customer.firstName} ${order.customer.lastName}`,
        code: order.customer.code,
        phone: order.customer.phone,
        email: order.customer.email,
      },
      lines: order.lines.map((line) => ({
        description: line.descriptionSnapshot,
        quantity: line.quantity,
        unitPrice: Number(line.unitPrice),
        totalAmount: Number(line.totalAmount),
      })),
      payments: order.payments.map((payment) => ({
        method: payment.method,
        status: payment.status,
        amount: Number(payment.amount),
        capturedAt: payment.capturedAt?.toISOString() ?? null,
      })),
    }
  })

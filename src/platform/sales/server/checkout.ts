import { randomUUID } from 'node:crypto'

import { Prisma } from '@prisma/client'
import type { PaymentMethod, ProductType } from '@prisma/client'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { buildAuditPayload } from '#/platform/audit/service'
import { authorizeAction } from '#/platform/auth/authorize'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'
import {
  calculateOrderAmounts,
  resolveCapturedAmount,
  resolveRefundableAmount,
  resolveSettlementAmount,
  resolveOutstandingBalance,
  resolveSalesOrderStatus,
  requiresElevatedRefundApproval,
  REFUND_APPROVAL_THRESHOLD,
} from '#/platform/sales/lib/order-pricing'
import type { CheckoutPaymentMethod } from '#/platform/sales/lib/order-pricing'
import { formatCurrency } from '#/shared/lib/formatting'

const PAYMENT_METHOD: Record<CheckoutPaymentMethod, PaymentMethod> = {
  card: 'CARD',
  momo: 'MOBILE_MONEY',
  cash: 'CASH',
  insurance: 'BANK_TRANSFER',
}

const orderLineInput = z.object({
  productId: z.string(),
  qty: z.number().int().positive(),
})

const baseOrderInput = z.object({
  customerId: z.string().min(1),
  items: z.array(orderLineInput).min(1),
  opticalBundle: z
    .object({
      lineGroupKey: z.string().optional(),
      productIds: z.array(z.string()).min(1),
      prescriptionId: z.string().optional().nullable(),
      measurementIds: z.array(z.string()).default([]),
      frameProductId: z.string().optional().nullable(),
      lensProductId: z.string().optional().nullable(),
      accessoryProductIds: z.array(z.string()).default([]),
      frameDetails: z.record(z.string(), z.unknown()).optional().nullable(),
      lensDetails: z.record(z.string(), z.unknown()).optional().nullable(),
      fittingDetails: z.record(z.string(), z.unknown()).optional().nullable(),
      complianceFlags: z.record(z.string(), z.unknown()).optional().nullable(),
    })
    .optional(),
})

const checkoutInput = baseOrderInput.extend({
  paymentMethod: z.enum(['card', 'momo', 'cash', 'insurance']),
  capturedAmount: z.number().nonnegative().optional(),
})

const confirmOrderInput = z.object({
  orderId: z.string().min(1),
  paymentMethod: z.enum(['card', 'momo', 'cash', 'insurance']),
  capturedAmount: z.number().nonnegative().optional(),
})

const settleBalanceInput = z.object({
  orderId: z.string().min(1),
  paymentMethod: z.enum(['card', 'momo', 'cash', 'insurance']),
  amount: z.number().positive(),
})

const refundOrderInput = z.object({
  orderId: z.string().min(1),
  reason: z.string().trim().min(3),
})

type TxClient = Prisma.TransactionClient

interface PreparedOrderLine {
  productId: string
  descriptionSnapshot: string
  quantity: number
  unitPrice: number
  totalAmount: number
  requiresPrescription: boolean
  trackInventory: boolean
  productType: ProductType
  lineGroupKey: string | null
  prescriptionId: string | null
}

interface PreparedOpticalBundle {
  lineGroupKey: string
  productId: string
  prescriptionId: string | null
  measurementIds: string[]
  frameProductId: string | null
  lensProductId: string | null
  accessoryProductIds: string[]
  frameDetails: Record<string, unknown> | null
  lensDetails: Record<string, unknown> | null
  fittingDetails: Record<string, unknown> | null
  complianceFlags: Record<string, unknown> | null
}

interface PreparedOrderPayload {
  customerId: string
  lines: PreparedOrderLine[]
  amounts: ReturnType<typeof calculateOrderAmounts>
  containsMadeToOrder: boolean
  opticalBundle: PreparedOpticalBundle | null
}

function isOpticalProduct(product: {
  category: string
  type: ProductType
  prescriptionPolicy: 'REQUIRED' | 'OPTIONAL' | 'NOT_APPLICABLE'
  metadata?: unknown
}) {
  return (
    product.type === 'MADE_TO_ORDER' ||
    product.prescriptionPolicy !== 'NOT_APPLICABLE' ||
    product.category === 'Frames' ||
    product.category === 'Lenses'
  )
}

function requiresMeasurement(product: {
  category: string
  type: ProductType
  opticalMetadata: Prisma.JsonValue | null
}) {
  const opticalMetadata = (product.opticalMetadata ?? {}) as {
    requiresMeasurements?: boolean
  }

  return (
    opticalMetadata.requiresMeasurements === true ||
    product.type === 'MADE_TO_ORDER' ||
    product.category === 'Lenses'
  )
}

function extractMeasurementIds(fittingDetails: Prisma.JsonValue | null | undefined): string[] {
  const details = (fittingDetails ?? {}) as { measurementIds?: unknown }
  return Array.isArray(details.measurementIds)
    ? details.measurementIds.filter((value): value is string => typeof value === 'string')
    : []
}

function toNullableJson(
  value: Record<string, unknown> | null | undefined,
): Prisma.NullableJsonNullValueInput | Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined
  if (value === null) return Prisma.JsonNull
  return value as Prisma.InputJsonValue
}

function consolidateItems(items: Array<{ productId: string; qty: number }>) {
  const quantities = new Map<string, number>()

  for (const item of items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.qty)
  }

  return [...quantities.entries()].map(([productId, qty]) => ({ productId, qty }))
}

async function nextOrderNumber(tx: TxClient, tenantId: string): Promise<string> {
  const count = await tx.salesOrder.count({ where: { tenantId } })

  for (let n = count + 1; n < count + 1000; n += 1) {
    const orderNumber = `SO-${1000 + n}`
    const exists = await tx.salesOrder.findFirst({
      where: { tenantId, orderNumber },
      select: { id: true },
    })

    if (!exists) return orderNumber
  }

  return `SO-${Date.now()}`
}

async function prepareOrderPayload(
  tx: TxClient,
  input: z.infer<typeof baseOrderInput>,
  scope: { tenantId: string; branchId: string },
): Promise<PreparedOrderPayload> {
  const customer = await tx.customer.findFirst({
    where: { id: input.customerId, tenantId: scope.tenantId, deletedAt: null },
    select: { id: true },
  })

  if (!customer) {
    throw new Error('Select a valid customer before checkout.')
  }

  const items = consolidateItems(input.items)
  const products = await tx.product.findMany({
    where: {
      id: { in: items.map((item) => item.productId) },
      tenantId: scope.tenantId,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      category: true,
      type: true,
      trackInventory: true,
      prescriptionPolicy: true,
      metadata: true,
      opticalMetadata: true,
      inventoryItems: {
        where: { tenantId: scope.tenantId, branchId: scope.branchId, locationCode: 'MAIN' },
        select: { onHandQuantity: true },
      },
    },
  })

  const byId = new Map(products.map((product) => [product.id, product]))

  const opticalBundle = input.opticalBundle
  const opticalProductIds = new Set(opticalBundle?.productIds ?? [])

  const lines = items.map((item) => {
    const product = byId.get(item.productId)
    if (!product) {
      throw new Error('A product in the cart is no longer available.')
    }

    const onHand = product.inventoryItems.reduce((sum, inventoryItem) => sum + inventoryItem.onHandQuantity, 0)
    if (product.trackInventory && onHand < item.qty) {
      throw new Error(`Not enough stock for ${product.name}.`)
    }

    const unitPrice = Number((product.metadata as { price?: number } | null)?.price ?? 0)

    return {
      productId: product.id,
      descriptionSnapshot: product.name,
      quantity: item.qty,
      unitPrice,
      totalAmount: unitPrice * item.qty,
      requiresPrescription: product.prescriptionPolicy === 'REQUIRED',
      trackInventory: product.trackInventory,
      productType: product.type,
      lineGroupKey: opticalProductIds.has(product.id) ? opticalBundle?.lineGroupKey ?? randomUUID() : null,
      prescriptionId:
        opticalProductIds.has(product.id) && product.prescriptionPolicy === 'REQUIRED'
          ? opticalBundle?.prescriptionId ?? null
          : null,
    } satisfies PreparedOrderLine
  })

  const opticalProducts = products.filter(isOpticalProduct)
  if (opticalProducts.length > 0 && !opticalBundle) {
    throw new Error('Configure the optical bundle before saving or checking out.')
  }

  let preparedOpticalBundle: PreparedOpticalBundle | null = null

  if (opticalBundle) {
    for (const productId of opticalBundle.productIds) {
      if (!items.some((item) => item.productId === productId)) {
        throw new Error('Optical bundle items must be present in the cart.')
      }
    }

    const bundleProducts = opticalBundle.productIds
      .map((productId) => byId.get(productId))
      .filter((product): product is NonNullable<typeof product> => Boolean(product))

    if (bundleProducts.some((product) => product.prescriptionPolicy === 'REQUIRED') && !opticalBundle.prescriptionId) {
      throw new Error('A prescription is required for this optical bundle.')
    }

    if (opticalBundle.prescriptionId) {
      const prescription = await tx.opticalPrescription.findFirst({
        where: {
          id: opticalBundle.prescriptionId,
          tenantId: scope.tenantId,
          customerId: customer.id,
        },
        select: { id: true },
      })

      if (!prescription) {
        throw new Error('Selected prescription is not available for this customer.')
      }
    }

    if (bundleProducts.some(requiresMeasurement)) {
      if (opticalBundle.measurementIds.length === 0) {
        throw new Error('Capture or select measurements before continuing.')
      }

      const measurementCount = await tx.opticalMeasurement.count({
        where: {
          tenantId: scope.tenantId,
          customerId: customer.id,
          id: { in: opticalBundle.measurementIds },
        },
      })

      if (measurementCount !== opticalBundle.measurementIds.length) {
        throw new Error('One or more selected measurements are not valid for this customer.')
      }
    }

    preparedOpticalBundle = {
      lineGroupKey: opticalBundle.lineGroupKey ?? lines.find((line) => line.lineGroupKey)?.lineGroupKey ?? randomUUID(),
      productId:
        opticalBundle.lensProductId ??
        opticalBundle.frameProductId ??
        opticalBundle.productIds[0],
      prescriptionId: opticalBundle.prescriptionId ?? null,
      measurementIds: opticalBundle.measurementIds,
      frameProductId: opticalBundle.frameProductId ?? null,
      lensProductId: opticalBundle.lensProductId ?? null,
      accessoryProductIds: opticalBundle.accessoryProductIds,
      frameDetails: opticalBundle.frameDetails ?? null,
      lensDetails: opticalBundle.lensDetails ?? null,
      fittingDetails: {
        ...(opticalBundle.fittingDetails ?? {}),
        measurementIds: opticalBundle.measurementIds,
      },
      complianceFlags: {
        prescriptionAttached: Boolean(opticalBundle.prescriptionId),
        measurementsReady: opticalBundle.measurementIds.length > 0,
        ...(opticalBundle.complianceFlags ?? {}),
      },
    }

    for (const line of lines) {
      if (!opticalProductIds.has(line.productId)) continue
      line.lineGroupKey = preparedOpticalBundle.lineGroupKey
      line.prescriptionId = line.requiresPrescription ? preparedOpticalBundle.prescriptionId : null
    }
  }

  const subtotal = lines.reduce((sum, line) => sum + line.totalAmount, 0)

  return {
    customerId: customer.id,
    lines,
    amounts: calculateOrderAmounts(subtotal),
    containsMadeToOrder: lines.some((line) => line.productType === 'MADE_TO_ORDER'),
    opticalBundle: preparedOpticalBundle,
  }
}

async function createQuoteRecord(
  tx: TxClient,
  payload: PreparedOrderPayload,
  scope: { tenantId: string; branchId: string },
  actorId: string | undefined,
  correlationId: string,
) {
  const orderNumber = await nextOrderNumber(tx, scope.tenantId)

  const order = await tx.salesOrder.create({
    data: {
      tenantId: scope.tenantId,
      branchId: scope.branchId,
      customerId: payload.customerId,
      orderNumber,
      status: 'DRAFT',
      currencyCode: 'RWF',
      subtotalAmount: payload.amounts.subtotal,
      discountAmount: payload.amounts.discount,
      taxAmount: payload.amounts.tax,
      totalAmount: payload.amounts.total,
      depositAmount: 0,
      balanceAmount: payload.amounts.total,
      quotedAt: new Date(),
    },
    select: { id: true, orderNumber: true, totalAmount: true },
  })

  let opticalConfigId: string | null = null
  if (payload.opticalBundle) {
    const config = await tx.opticalOrderConfiguration.create({
      data: {
        tenantId: scope.tenantId,
        productId: payload.opticalBundle.productId,
        frameProductId: payload.opticalBundle.frameProductId,
        lensProductId: payload.opticalBundle.lensProductId,
        accessoryProductIds: payload.opticalBundle.accessoryProductIds,
        configurationStatus: 'READY',
        frameDetails: toNullableJson(payload.opticalBundle.frameDetails),
        lensDetails: toNullableJson(payload.opticalBundle.lensDetails),
        fittingDetails: toNullableJson(payload.opticalBundle.fittingDetails),
        complianceFlags: toNullableJson(payload.opticalBundle.complianceFlags),
      },
      select: { id: true },
    })
    opticalConfigId = config.id
  }

  await tx.salesOrderLine.createMany({
    data: payload.lines.map((line) => ({
      tenantId: scope.tenantId,
      orderId: order.id,
      productId: line.productId,
      descriptionSnapshot: line.descriptionSnapshot,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      totalAmount: line.totalAmount,
      requiresPrescription: line.requiresPrescription,
      prescriptionId: line.prescriptionId,
      lineGroupKey: line.lineGroupKey,
      opticalConfigId: line.lineGroupKey ? opticalConfigId : null,
    })),
  })

  await tx.auditEvent.create({
    data: buildAuditPayload({
      eventType: 'ORDER_QUOTED',
      entityType: 'sales_order',
      entityId: order.id,
      actorId,
      tenantId: scope.tenantId,
      branchId: scope.branchId,
      correlationId,
      metadata: {
        orderNumber: order.orderNumber,
        totalAmount: Number(order.totalAmount),
        lineCount: payload.lines.length,
      },
    }),
  })

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    total: Number(order.totalAmount),
  }
}

async function applyConfirmedOrderSideEffects(
  tx: TxClient,
  input: {
    orderId: string
    orderNumber: string
    customerId: string
    tenantId: string
    branchId: string
    paymentMethod: CheckoutPaymentMethod
    capturedAmount: number
    balanceAmount: number
    status: 'CONFIRMED' | 'IN_FULFILLMENT'
    lines: PreparedOrderLine[]
    actorId: string | undefined
    correlationId: string
  },
) {
  if (input.capturedAmount > 0) {
    await createCapturedPaymentRecord(tx, {
      tenantId: input.tenantId,
      branchId: input.branchId,
      orderId: input.orderId,
      paymentMethod: input.paymentMethod,
      amount: input.capturedAmount,
    })
  }

  for (const line of input.lines) {
    if (!line.trackInventory) continue

    await tx.inventoryItem.updateMany({
      where: {
        tenantId: input.tenantId,
        branchId: input.branchId,
        productId: line.productId,
        locationCode: 'MAIN',
      },
      data: { onHandQuantity: { decrement: line.quantity } },
    })

    await tx.inventoryMovement.create({
      data: {
        tenantId: input.tenantId,
        branchId: input.branchId,
        productId: line.productId,
        movementType: 'SALE',
        quantityDelta: -line.quantity,
        referenceType: 'sales_order',
        referenceId: input.orderId,
      },
    })
  }

  await tx.auditEvent.create({
    data: buildAuditPayload({
      eventType: 'ORDER_CONFIRMED',
      entityType: 'sales_order',
      entityId: input.orderId,
      actorId: input.actorId,
      tenantId: input.tenantId,
      branchId: input.branchId,
      correlationId: input.correlationId,
      metadata: {
        orderNumber: input.orderNumber,
        status: input.status,
        balanceAmount: input.balanceAmount,
      },
    }),
  })

  await appendPaymentCapturedAudit(tx, input)
  await recordOrderDocuments(tx, input)
  await ensureLabWorkOrderForConfirmedOrder(tx, input)
}

const SEVEN_YEARS_MS = 1000 * 60 * 60 * 24 * 365 * 7

/**
 * Issues the financial documents for a confirmed order: an INVOICE (the bill)
 * always, and a RECEIPT (proof of payment) when money was captured. The
 * documents are rendered on demand by the /documents/$orderId route; the rows
 * record issuance + a 7-year retention horizon (SRS §11.4).
 */
async function recordOrderDocuments(
  tx: TxClient,
  input: {
    orderId: string
    orderNumber: string
    customerId: string
    tenantId: string
    branchId: string
    capturedAmount: number
  },
) {
  const retentionUntil = new Date(Date.now() + SEVEN_YEARS_MS)

  await tx.document.create({
    data: {
      tenantId: input.tenantId,
      branchId: input.branchId,
      customerId: input.customerId,
      orderId: input.orderId,
      kind: 'INVOICE',
      storageKey: `orders/${input.orderId}/invoice`,
      fileName: `invoice-${input.orderNumber}.html`,
      mimeType: 'text/html',
      retentionUntil,
    },
  })

  if (input.capturedAmount > 0) {
    await tx.document.create({
      data: {
        tenantId: input.tenantId,
        branchId: input.branchId,
        customerId: input.customerId,
        orderId: input.orderId,
        kind: 'RECEIPT',
        storageKey: `orders/${input.orderId}/receipt`,
        fileName: `receipt-${input.orderNumber}.html`,
        mimeType: 'text/html',
        retentionUntil,
      },
    })
  }
}

async function ensureLabWorkOrderForConfirmedOrder(
  tx: TxClient,
  input: {
    orderId: string
    tenantId: string
    branchId: string
    status: 'CONFIRMED' | 'IN_FULFILLMENT'
    lines: PreparedOrderLine[]
    actorId: string | undefined
  },
) {
  if (input.status !== 'IN_FULFILLMENT') {
    return
  }

  const madeToOrderLines = input.lines.filter((line) => line.productType === 'MADE_TO_ORDER')
  if (madeToOrderLines.length === 0) {
    return
  }

  const existing = await tx.labWorkOrder.findFirst({
    where: {
      tenantId: input.tenantId,
      salesOrderId: input.orderId,
      parentLabWorkOrderId: null,
      isRemake: false,
    },
    select: { id: true },
  })

  if (existing) {
    return
  }

  const dueAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 3)
  const itemSummary = madeToOrderLines.map((line) => ({
    productId: line.productId,
    description: line.descriptionSnapshot,
    quantity: line.quantity,
  }))

  await tx.labWorkOrder.create({
    data: {
      tenantId: input.tenantId,
      branchId: input.branchId,
      salesOrderId: input.orderId,
      createdById: input.actorId ?? null,
      dueAt,
      status: 'AWAITING_STOCK',
      metadata: {
        frame: itemSummary[0]?.description ?? 'Custom optical bundle',
        lensType: itemSummary.slice(1).map((item) => item.description).join(', ') || itemSummary[0]?.description || 'Made-to-order',
        lineItems: itemSummary,
        vendorMode: 'IN_HOUSE',
      },
    },
  })
}

async function createCapturedPaymentRecord(
  tx: TxClient,
  input: {
    tenantId: string
    branchId: string
    orderId: string
    paymentMethod: CheckoutPaymentMethod
    amount: number
  },
) {
  if (input.amount <= 0) {
    return null
  }

  // Cash payments are attributed to the branch's open cash session so the
  // end-of-day reconciliation can reconcile expected vs counted cash.
  let cashSessionId: string | null = null
  if (input.paymentMethod === 'cash') {
    const session = await tx.cashSession.findFirst({
      where: { tenantId: input.tenantId, branchId: input.branchId, closedAt: null },
      select: { id: true },
    })
    cashSessionId = session?.id ?? null
  }

  return tx.payment.create({
    data: {
      tenantId: input.tenantId,
      branchId: input.branchId,
      orderId: input.orderId,
      cashSessionId,
      method: PAYMENT_METHOD[input.paymentMethod],
      status: 'CAPTURED',
      amount: input.amount,
      currencyCode: 'RWF',
      capturedAt: new Date(),
    },
  })
}

async function appendPaymentCapturedAudit(
  tx: TxClient,
  input: {
    orderId: string
    orderNumber: string
    tenantId: string
    branchId: string
    paymentMethod: CheckoutPaymentMethod
    capturedAmount: number
    balanceAmount: number
    actorId: string | undefined
    correlationId: string
  },
) {
  if (input.capturedAmount <= 0) {
    return
  }

  await tx.auditEvent.create({
    data: buildAuditPayload({
      eventType: 'PAYMENT_CAPTURED',
      entityType: 'sales_order',
      entityId: input.orderId,
      actorId: input.actorId,
      tenantId: input.tenantId,
      branchId: input.branchId,
      correlationId: input.correlationId,
      metadata: {
        orderNumber: input.orderNumber,
        paymentMethod: input.paymentMethod,
        capturedAmount: input.capturedAmount,
        balanceAmount: input.balanceAmount,
      },
    }),
  })
}

function requireScopedBranch(
  scope: { tenantId: string; branchId: string | null },
): { tenantId: string; branchId: string } {
  if (!scope.branchId) {
    throw new Error('A branch context is required to check out.')
  }

  return {
    tenantId: scope.tenantId,
    branchId: scope.branchId,
  }
}

export const createQuote = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => baseOrderInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = requireScopedBranch(await authorizeAction(context, 'sales.quote'))

    return prisma.$transaction(async (tx) => {
      const payload = await prepareOrderPayload(tx, data, scope)

      return createQuoteRecord(
        tx,
        payload,
        scope,
        context.session?.userId,
        context.correlationId,
      )
    })
  })

export const confirmOrder = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => confirmOrderInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = requireScopedBranch(await authorizeAction(context, 'sales.checkout'))

    return prisma.$transaction(async (tx) => {
      const order = await tx.salesOrder.findFirst({
        where: {
          id: data.orderId,
          tenantId: scope.tenantId,
          branchId: scope.branchId,
        },
        select: {
          id: true,
          orderNumber: true,
          customerId: true,
          status: true,
          totalAmount: true,
          lines: {
            select: {
              productId: true,
              quantity: true,
              lineGroupKey: true,
              prescriptionId: true,
              opticalConfigId: true,
              opticalConfiguration: {
                select: {
                  frameProductId: true,
                  lensProductId: true,
                  accessoryProductIds: true,
                  frameDetails: true,
                  lensDetails: true,
                  fittingDetails: true,
                  complianceFlags: true,
                },
              },
            },
          },
        },
      })

      if (!order) {
        throw new Error('Quote not found.')
      }

      if (order.status !== 'DRAFT') {
        throw new Error('This order has already been confirmed.')
      }

      const payload = await prepareOrderPayload(
        tx,
        {
          customerId: order.customerId,
          items: order.lines.map((line) => ({
            productId: line.productId,
            qty: line.quantity,
          })),
          opticalBundle: order.lines.find((line) => line.lineGroupKey)
            ? {
                lineGroupKey: order.lines.find((line) => line.lineGroupKey)?.lineGroupKey ?? undefined,
                productIds: order.lines
                  .filter((line) => line.lineGroupKey)
                  .map((line) => line.productId),
                prescriptionId:
                  order.lines.find((line) => line.prescriptionId)?.prescriptionId ?? null,
                measurementIds: extractMeasurementIds(
                  order.lines.find((line) => line.opticalConfiguration)?.opticalConfiguration?.fittingDetails,
                ),
                frameProductId:
                  order.lines.find((line) => line.opticalConfiguration)?.opticalConfiguration?.frameProductId ?? null,
                lensProductId:
                  order.lines.find((line) => line.opticalConfiguration)?.opticalConfiguration?.lensProductId ?? null,
                accessoryProductIds:
                  ((order.lines.find((line) => line.opticalConfiguration)?.opticalConfiguration?.accessoryProductIds ??
                    []) as string[]),
                frameDetails:
                  ((order.lines.find((line) => line.opticalConfiguration)?.opticalConfiguration?.frameDetails ??
                    null) as Record<string, unknown> | null),
                lensDetails:
                  ((order.lines.find((line) => line.opticalConfiguration)?.opticalConfiguration?.lensDetails ??
                    null) as Record<string, unknown> | null),
                fittingDetails:
                  ((order.lines.find((line) => line.opticalConfiguration)?.opticalConfiguration?.fittingDetails ??
                    null) as Record<string, unknown> | null),
                complianceFlags:
                  ((order.lines.find((line) => line.opticalConfiguration)?.opticalConfiguration?.complianceFlags ??
                    null) as Record<string, unknown> | null),
              }
            : undefined,
        },
        scope,
      )

      const capturedAmount =
        data.paymentMethod === 'cash'
          ? resolveCapturedAmount({
              paymentMethod: data.paymentMethod,
              total: payload.amounts.total,
              cashReceived: data.capturedAmount,
            })
          : data.paymentMethod === 'insurance'
            ? resolveCapturedAmount({
                paymentMethod: data.paymentMethod,
                total: payload.amounts.total,
                insuranceCovered: data.capturedAmount,
              })
            : resolveCapturedAmount({
                paymentMethod: data.paymentMethod,
                total: payload.amounts.total,
              })

      if (capturedAmount <= 0) {
        throw new Error('Enter an amount to collect before confirming payment.')
      }

      const balanceAmount = resolveOutstandingBalance(payload.amounts.total, capturedAmount)
      const status = resolveSalesOrderStatus({
        containsMadeToOrder: payload.containsMadeToOrder,
      })

      await tx.salesOrder.update({
        where: { id: order.id },
        data: {
          status,
          subtotalAmount: payload.amounts.subtotal,
          discountAmount: payload.amounts.discount,
          taxAmount: payload.amounts.tax,
          totalAmount: payload.amounts.total,
          depositAmount: capturedAmount,
          balanceAmount,
          confirmedAt: new Date(),
        },
      })

      await applyConfirmedOrderSideEffects(tx, {
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerId: order.customerId,
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        paymentMethod: data.paymentMethod,
        capturedAmount,
        balanceAmount,
        status,
        lines: payload.lines,
        actorId: context.session?.userId,
        correlationId: context.correlationId,
      })

      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        total: payload.amounts.total,
        capturedAmount,
        balanceAmount,
        status,
      }
    })
  })

export const createSale = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => checkoutInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = requireScopedBranch(await authorizeAction(context, 'sales.checkout'))

    return prisma.$transaction(async (tx) => {
      const payload = await prepareOrderPayload(tx, data, scope)
      const capturedAmount =
        data.paymentMethod === 'cash'
          ? resolveCapturedAmount({
              paymentMethod: data.paymentMethod,
              total: payload.amounts.total,
              cashReceived: data.capturedAmount,
            })
          : data.paymentMethod === 'insurance'
            ? resolveCapturedAmount({
                paymentMethod: data.paymentMethod,
                total: payload.amounts.total,
                insuranceCovered: data.capturedAmount,
              })
            : resolveCapturedAmount({
                paymentMethod: data.paymentMethod,
                total: payload.amounts.total,
              })

      if (capturedAmount <= 0) {
        throw new Error('Enter an amount to collect before confirming payment.')
      }

      const balanceAmount = resolveOutstandingBalance(payload.amounts.total, capturedAmount)
      const status = resolveSalesOrderStatus({
        containsMadeToOrder: payload.containsMadeToOrder,
      })
      const orderNumber = await nextOrderNumber(tx, scope.tenantId)

      const order = await tx.salesOrder.create({
        data: {
          tenantId: scope.tenantId,
          branchId: scope.branchId,
          customerId: payload.customerId,
          orderNumber,
          status,
          currencyCode: 'RWF',
          subtotalAmount: payload.amounts.subtotal,
          discountAmount: payload.amounts.discount,
          taxAmount: payload.amounts.tax,
          totalAmount: payload.amounts.total,
          depositAmount: capturedAmount,
          balanceAmount,
          confirmedAt: new Date(),
        },
        select: { id: true, orderNumber: true },
      })

      let opticalConfigId: string | null = null
      if (payload.opticalBundle) {
        const config = await tx.opticalOrderConfiguration.create({
          data: {
            tenantId: scope.tenantId,
            productId: payload.opticalBundle.productId,
            frameProductId: payload.opticalBundle.frameProductId,
            lensProductId: payload.opticalBundle.lensProductId,
            accessoryProductIds: payload.opticalBundle.accessoryProductIds,
            configurationStatus: 'READY',
            frameDetails: toNullableJson(payload.opticalBundle.frameDetails),
            lensDetails: toNullableJson(payload.opticalBundle.lensDetails),
            fittingDetails: toNullableJson(payload.opticalBundle.fittingDetails),
            complianceFlags: toNullableJson(payload.opticalBundle.complianceFlags),
          },
          select: { id: true },
        })
        opticalConfigId = config.id
      }

      await tx.salesOrderLine.createMany({
        data: payload.lines.map((line) => ({
          tenantId: scope.tenantId,
          orderId: order.id,
          productId: line.productId,
          descriptionSnapshot: line.descriptionSnapshot,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          totalAmount: line.totalAmount,
          requiresPrescription: line.requiresPrescription,
          prescriptionId: line.prescriptionId,
          lineGroupKey: line.lineGroupKey,
          opticalConfigId: line.lineGroupKey ? opticalConfigId : null,
        })),
      })

      await applyConfirmedOrderSideEffects(tx, {
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerId: payload.customerId,
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        paymentMethod: data.paymentMethod,
        capturedAmount,
        balanceAmount,
        status,
        lines: payload.lines,
        actorId: context.session?.userId,
        correlationId: context.correlationId,
      })

      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        total: payload.amounts.total,
        capturedAmount,
        balanceAmount,
        status,
      }
    })
  })

export const settleOrderBalance = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => settleBalanceInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = requireScopedBranch(await authorizeAction(context, 'payments.capture'))

    return prisma.$transaction(async (tx) => {
      const order = await tx.salesOrder.findFirst({
        where: {
          id: data.orderId,
          tenantId: scope.tenantId,
          branchId: scope.branchId,
        },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          totalAmount: true,
          depositAmount: true,
          balanceAmount: true,
        },
      })

      if (!order) {
        throw new Error('Order not found.')
      }

      if (order.status === 'DRAFT' || order.status === 'REFUNDED' || order.status === 'CANCELLED') {
        throw new Error('This order cannot accept additional payments.')
      }

      const settlementAmount = resolveSettlementAmount(Number(order.balanceAmount), data.amount)
      if (settlementAmount <= 0) {
        throw new Error('This order does not have any outstanding balance.')
      }

      const nextDepositAmount = Number(order.depositAmount) + settlementAmount
      const nextBalanceAmount = resolveOutstandingBalance(Number(order.totalAmount), nextDepositAmount)

      await tx.salesOrder.update({
        where: { id: order.id },
        data: {
          depositAmount: nextDepositAmount,
          balanceAmount: nextBalanceAmount,
        },
      })

      await createCapturedPaymentRecord(tx, {
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        orderId: order.id,
        paymentMethod: data.paymentMethod,
        amount: settlementAmount,
      })

      await appendPaymentCapturedAudit(tx, {
        orderId: order.id,
        orderNumber: order.orderNumber,
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        paymentMethod: data.paymentMethod,
        capturedAmount: settlementAmount,
        balanceAmount: nextBalanceAmount,
        actorId: context.session?.userId,
        correlationId: context.correlationId,
      })

      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        capturedAmount: settlementAmount,
        balanceAmount: nextBalanceAmount,
      }
    })
  })

export const refundOrder = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => refundOrderInput.parse(input))
  .handler(async ({ context, data }) => {
    const authorized = await authorizeAction(context, 'sales.refund')
    const scope = requireScopedBranch(authorized)

    return prisma.$transaction(async (tx) => {
      const order = await tx.salesOrder.findFirst({
        where: {
          id: data.orderId,
          tenantId: scope.tenantId,
          branchId: scope.branchId,
        },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          customerId: true,
          totalAmount: true,
          balanceAmount: true,
          lines: {
            select: {
              productId: true,
              quantity: true,
              product: {
                select: {
                  trackInventory: true,
                },
              },
            },
          },
          payments: {
            select: {
              id: true,
              amount: true,
              status: true,
            },
          },
          refunds: {
            select: {
              amount: true,
            },
          },
        },
      })

      if (!order) {
        throw new Error('Order not found.')
      }

      if (order.status === 'DRAFT' || order.status === 'REFUNDED' || order.status === 'CANCELLED') {
        throw new Error('This order cannot be refunded.')
      }

      const capturedAmount = order.payments
        .filter((payment) => payment.status === 'CAPTURED' || payment.status === 'PARTIALLY_REFUNDED')
        .reduce((sum, payment) => sum + Number(payment.amount), 0)
      const refundedAmount = order.refunds.reduce((sum, refund) => sum + Number(refund.amount), 0)
      const refundableAmount = resolveRefundableAmount(capturedAmount, refundedAmount)

      if (refundableAmount <= 0) {
        throw new Error('There is no refundable payment on this order.')
      }

      if (
        requiresElevatedRefundApproval(refundableAmount) &&
        !authorized.isPlatformAdmin &&
        !authorized.permissions.has('tenant.manage')
      ) {
        throw new Error(
          `Refunds over ${formatCurrency(REFUND_APPROVAL_THRESHOLD, 'RWF')} require a tenant administrator's approval.`,
        )
      }

      const primaryPayment = order.payments.find(
        (payment) => payment.status === 'CAPTURED' || payment.status === 'PARTIALLY_REFUNDED',
      )

      await tx.refund.create({
        data: {
          tenantId: scope.tenantId,
          branchId: scope.branchId,
          orderId: order.id,
          paymentId: primaryPayment?.id ?? null,
          amount: refundableAmount,
          reason: data.reason,
          approvedBy: context.session?.userId ?? null,
          approvedAt: new Date(),
        },
      })

      await tx.salesOrder.update({
        where: { id: order.id },
        data: {
          status: 'REFUNDED',
          depositAmount: 0,
          balanceAmount: 0,
        },
      })

      await tx.payment.updateMany({
        where: {
          orderId: order.id,
          status: {
            in: ['CAPTURED', 'PARTIALLY_REFUNDED'],
          },
        },
        data: {
          status: 'REFUNDED',
        },
      })

      for (const line of order.lines) {
        if (!line.product.trackInventory) continue

        await tx.inventoryItem.updateMany({
          where: {
            tenantId: scope.tenantId,
            branchId: scope.branchId,
            productId: line.productId,
            locationCode: 'MAIN',
          },
          data: {
            onHandQuantity: { increment: line.quantity },
          },
        })

        await tx.inventoryMovement.create({
          data: {
            tenantId: scope.tenantId,
            branchId: scope.branchId,
            productId: line.productId,
            movementType: 'RETURN',
            quantityDelta: line.quantity,
            referenceType: 'sales_order',
            referenceId: order.id,
            reasonCode: 'refund',
          },
        })
      }

      await tx.auditEvent.create({
        data: buildAuditPayload({
          eventType: 'REFUND_APPROVED',
          entityType: 'sales_order',
          entityId: order.id,
          actorId: context.session?.userId,
          tenantId: scope.tenantId,
          branchId: scope.branchId,
          correlationId: context.correlationId,
          metadata: {
            orderNumber: order.orderNumber,
            refundAmount: refundableAmount,
            reason: data.reason,
          },
        }),
      })

      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        refundAmount: refundableAmount,
      }
    })
  })

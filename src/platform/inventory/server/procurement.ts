import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { authorizeAction } from '#/platform/auth/authorize'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

export interface StockMovementRow {
  id: string
  sku: string
  productName: string
  movementType: string
  quantityDelta: number
  reasonCode: string | null
  referenceLabel: string | null
  createdAt: string
}

export interface ReorderSuggestionRow {
  productId: string
  sku: string
  productName: string
  brand: string
  category: string
  onHandQuantity: number
  reorderPoint: number
  suggestedQuantity: number
  status: 'low_stock' | 'out_of_stock'
  latestPurchaseOrder: {
    id: string
    reference: string
    status: string
    quantityOrdered: number
    quantityReceived: number
  } | null
}

export interface PurchaseOrderRow {
  id: string
  reference: string
  supplierName: string
  status: string
  currencyCode: string
  orderedAt: string | null
  receivedAt: string | null
  createdAt: string
  lineCount: number
  lines: Array<{
    id: string
    productId: string
    productName: string
    sku: string
    quantityOrdered: number
    quantityReceived: number
    unitCost: number
  }>
}

export interface ProcurementSnapshot {
  stockMovements: StockMovementRow[]
  reorderSuggestions: ReorderSuggestionRow[]
  purchaseOrders: PurchaseOrderRow[]
}

const createPurchaseOrderInput = z.object({
  productId: z.string().min(1),
  supplierName: z.string().trim().min(2),
  quantityOrdered: z.number().int().positive(),
  unitCost: z.number().positive(),
})

const receivePurchaseOrderInput = z.object({
  purchaseOrderId: z.string().min(1),
})

function requireScopedBranch(
  scope: Awaited<ReturnType<typeof resolveDataScope>>,
): { tenantId: string; branchId: string } {
  if (!scope?.branchId) {
    throw new Error('A branch context is required for inventory operations.')
  }

  return {
    tenantId: scope.tenantId,
    branchId: scope.branchId,
  }
}

function nextSupplierCode(currentCount: number) {
  return `SUP-${String(currentCount + 1).padStart(3, '0')}`
}

async function nextPurchaseOrderReference(tenantId: string) {
  const count = await prisma.purchaseOrder.count({ where: { tenantId } })

  for (let n = count + 1; n < count + 1000; n += 1) {
    const reference = `PO-${String(1000 + n)}`
    const exists = await prisma.purchaseOrder.findFirst({
      where: { tenantId, reference },
      select: { id: true },
    })
    if (!exists) return reference
  }

  return `PO-${Date.now()}`
}

async function loadProcurementSnapshot(scope: { tenantId: string; branchId: string }): Promise<ProcurementSnapshot> {
  const [stockMovements, products, purchaseOrders] = await Promise.all([
    prisma.inventoryMovement.findMany({
      where: {
        tenantId: scope.tenantId,
        branchId: scope.branchId,
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        movementType: true,
        quantityDelta: true,
        reasonCode: true,
        referenceType: true,
        referenceId: true,
        createdAt: true,
        product: {
          select: {
            sku: true,
            name: true,
          },
        },
      },
    }),
    prisma.product.findMany({
      where: { tenantId: scope.tenantId, isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        sku: true,
        name: true,
        category: true,
        metadata: true,
        inventoryItems: {
          where: { branchId: scope.branchId },
          select: { onHandQuantity: true, reorderPoint: true },
        },
      },
    }),
    prisma.purchaseOrder.findMany({
      where: {
        tenantId: scope.tenantId,
        branchId: scope.branchId,
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 12,
      select: {
        id: true,
        reference: true,
        status: true,
        currencyCode: true,
        orderedAt: true,
        receivedAt: true,
        createdAt: true,
        supplier: {
          select: { name: true },
        },
        lines: {
          select: {
            id: true,
            productId: true,
            quantityOrdered: true,
            quantityReceived: true,
            unitCost: true,
            product: {
              select: {
                name: true,
                sku: true,
              },
            },
          },
        },
      },
    }),
  ])

  const latestPurchaseOrderByProduct = new Map<string, ReorderSuggestionRow['latestPurchaseOrder']>()
  for (const purchaseOrder of purchaseOrders) {
    for (const line of purchaseOrder.lines) {
      if (!latestPurchaseOrderByProduct.has(line.productId)) {
        latestPurchaseOrderByProduct.set(line.productId, {
          id: purchaseOrder.id,
          reference: purchaseOrder.reference,
          status: purchaseOrder.status,
          quantityOrdered: line.quantityOrdered,
          quantityReceived: line.quantityReceived,
        })
      }
    }
  }

  const reorderSuggestions = products
    .map((product) => {
      const inventoryItem = product.inventoryItems.at(0)
      const onHandQuantity = inventoryItem?.onHandQuantity ?? 0
      const reorderPoint = inventoryItem?.reorderPoint ?? 0

      if (reorderPoint <= 0 || onHandQuantity > reorderPoint) {
        return null
      }

      const metadata = (product.metadata ?? {}) as { brand?: string }
      const suggestedQuantity = Math.max(reorderPoint * 2 - onHandQuantity, reorderPoint)

      return {
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        brand: metadata.brand ?? product.name.split(' ')[0],
        category: product.category,
        onHandQuantity,
        reorderPoint,
        suggestedQuantity,
        status: onHandQuantity <= 0 ? 'out_of_stock' : 'low_stock',
        latestPurchaseOrder: latestPurchaseOrderByProduct.get(product.id) ?? null,
      } satisfies ReorderSuggestionRow
    })
    .filter((product): product is ReorderSuggestionRow => Boolean(product))

  return {
    stockMovements: stockMovements.map((movement) => ({
      id: movement.id,
      sku: movement.product.sku,
      productName: movement.product.name,
      movementType: movement.movementType,
      quantityDelta: movement.quantityDelta,
      reasonCode: movement.reasonCode,
      referenceLabel: movement.referenceType && movement.referenceId
        ? `${movement.referenceType.replace(/_/g, ' ')}`
        : null,
      createdAt: movement.createdAt.toISOString(),
    })),
    reorderSuggestions,
    purchaseOrders: purchaseOrders.map((purchaseOrder) => ({
      id: purchaseOrder.id,
      reference: purchaseOrder.reference,
      supplierName: purchaseOrder.supplier.name,
      status: purchaseOrder.status,
      currencyCode: purchaseOrder.currencyCode,
      orderedAt: purchaseOrder.orderedAt?.toISOString() ?? null,
      receivedAt: purchaseOrder.receivedAt?.toISOString() ?? null,
      createdAt: purchaseOrder.createdAt.toISOString(),
      lineCount: purchaseOrder.lines.length,
      lines: purchaseOrder.lines.map((line) => ({
        id: line.id,
        productId: line.productId,
        productName: line.product.name,
        sku: line.product.sku,
        quantityOrdered: line.quantityOrdered,
        quantityReceived: line.quantityReceived,
        unitCost: Number(line.unitCost),
      })),
    })),
  }
}

export const listProcurementSnapshot = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }) => {
    const scope = requireScopedBranch(await resolveDataScope(context))
    return loadProcurementSnapshot(scope)
  })

export const createPurchaseOrder = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => createPurchaseOrderInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = requireScopedBranch(await authorizeAction(context, 'inventory.adjust'))

    const product = await prisma.product.findFirst({
      where: {
        id: data.productId,
        tenantId: scope.tenantId,
        isActive: true,
      },
      select: { id: true },
    })

    if (!product) {
      throw new Error('Product not found.')
    }

    const supplier = await prisma.$transaction(async (tx) => {
      const existing = await tx.supplier.findFirst({
        where: {
          tenantId: scope.tenantId,
          name: {
            equals: data.supplierName,
            mode: 'insensitive',
          },
        },
      })

      if (existing) {
        return existing
      }

      const supplierCount = await tx.supplier.count({ where: { tenantId: scope.tenantId } })
      return tx.supplier.create({
        data: {
          tenantId: scope.tenantId,
          code: nextSupplierCode(supplierCount),
          name: data.supplierName,
        },
      })
    })

    const reference = await nextPurchaseOrderReference(scope.tenantId)

    const purchaseOrder = await prisma.purchaseOrder.create({
      data: {
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        supplierId: supplier.id,
        reference,
        status: 'SUBMITTED',
        currencyCode: 'RWF',
        orderedAt: new Date(),
        lines: {
          create: {
            tenantId: scope.tenantId,
            productId: data.productId,
            quantityOrdered: data.quantityOrdered,
            unitCost: data.unitCost,
          },
        },
      },
      select: {
        id: true,
        reference: true,
      },
    })

    return purchaseOrder
  })

export const receivePurchaseOrder = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => receivePurchaseOrderInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = requireScopedBranch(await authorizeAction(context, 'inventory.adjust'))

    return prisma.$transaction(async (tx) => {
      const purchaseOrder = await tx.purchaseOrder.findFirst({
        where: {
          id: data.purchaseOrderId,
          tenantId: scope.tenantId,
          branchId: scope.branchId,
        },
        select: {
          id: true,
          reference: true,
          status: true,
          lines: {
            select: {
              id: true,
              productId: true,
              quantityOrdered: true,
              quantityReceived: true,
            },
          },
        },
      })

      if (!purchaseOrder) {
        throw new Error('Purchase order not found.')
      }

      if (purchaseOrder.status === 'RECEIVED' || purchaseOrder.status === 'CANCELLED') {
        throw new Error('This purchase order can no longer be received.')
      }

      for (const line of purchaseOrder.lines) {
        const remainingQuantity = line.quantityOrdered - line.quantityReceived
        if (remainingQuantity <= 0) continue

        await tx.purchaseOrderLine.update({
          where: { id: line.id },
          data: {
            quantityReceived: line.quantityOrdered,
          },
        })

        const inventoryItem = await tx.inventoryItem.findFirst({
          where: {
            tenantId: scope.tenantId,
            branchId: scope.branchId,
            productId: line.productId,
            locationCode: 'MAIN',
          },
          select: {
            id: true,
          },
        })

        if (inventoryItem) {
          await tx.inventoryItem.update({
            where: { id: inventoryItem.id },
            data: {
              onHandQuantity: { increment: remainingQuantity },
            },
          })
        } else {
          await tx.inventoryItem.create({
            data: {
              tenantId: scope.tenantId,
              branchId: scope.branchId,
              productId: line.productId,
              locationCode: 'MAIN',
              onHandQuantity: remainingQuantity,
            },
          })
        }

        await tx.inventoryMovement.create({
          data: {
            tenantId: scope.tenantId,
            branchId: scope.branchId,
            productId: line.productId,
            movementType: 'RECEIPT',
            quantityDelta: remainingQuantity,
            reasonCode: 'purchase_order_receipt',
            referenceType: 'purchase_order',
            referenceId: purchaseOrder.id,
            metadata: {
              reference: purchaseOrder.reference,
            },
          },
        })
      }

      await tx.purchaseOrder.update({
        where: { id: purchaseOrder.id },
        data: {
          status: 'RECEIVED',
          receivedAt: new Date(),
        },
      })

      return {
        id: purchaseOrder.id,
        reference: purchaseOrder.reference,
      }
    })
  })

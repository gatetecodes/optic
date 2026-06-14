import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { authorizeAction } from '#/platform/auth/authorize'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

export interface TenantBranchOption {
  id: string
  name: string
  code: string
}

export interface TransferRow {
  id: string
  reference: string
  productName: string
  sku: string
  fromBranch: string
  toBranch: string
  quantity: number
  status: string
  sentAt: string
  receivedAt: string | null
}

async function nextTransferReference(tenantId: string) {
  const count = await prisma.stockTransfer.count({ where: { tenantId } })
  for (let n = count + 1; n < count + 1000; n += 1) {
    const reference = `TR-${String(1000 + n)}`
    const exists = await prisma.stockTransfer.findFirst({ where: { tenantId, reference }, select: { id: true } })
    if (!exists) return reference
  }
  return `TR-${Date.now()}`
}

export const listTenantBranches = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }): Promise<TenantBranchOption[]> => {
    const scope = await resolveDataScope(context)
    if (!scope) return []
    const branches = await prisma.branch.findMany({
      where: { tenantId: scope.tenantId, isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, code: true },
    })
    return branches
  })

export const listTransfers = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }): Promise<TransferRow[]> => {
    const scope = await resolveDataScope(context)
    if (!scope) return []
    const transfers = await prisma.stockTransfer.findMany({
      where: { tenantId: scope.tenantId },
      orderBy: { sentAt: 'desc' },
      take: 20,
      select: {
        id: true,
        reference: true,
        quantity: true,
        status: true,
        sentAt: true,
        receivedAt: true,
        product: { select: { name: true, sku: true } },
        fromBranch: { select: { name: true } },
        toBranch: { select: { name: true } },
      },
    })
    return transfers.map((transfer) => ({
      id: transfer.id,
      reference: transfer.reference,
      productName: transfer.product.name,
      sku: transfer.product.sku,
      fromBranch: transfer.fromBranch.name,
      toBranch: transfer.toBranch.name,
      quantity: transfer.quantity,
      status: transfer.status,
      sentAt: transfer.sentAt.toISOString(),
      receivedAt: transfer.receivedAt?.toISOString() ?? null,
    }))
  })

const createTransferInput = z.object({
  fromBranchId: z.string().min(1),
  toBranchId: z.string().min(1),
  productId: z.string().min(1),
  quantity: z.number().int().positive(),
  notes: z.string().trim().optional(),
})

export const createTransfer = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => createTransferInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'inventory.transfer')
    const { tenantId, actorId } = scope

    if (data.fromBranchId === data.toBranchId) {
      throw new Error('Source and destination branches must be different.')
    }

    const branches = await prisma.branch.findMany({
      where: { id: { in: [data.fromBranchId, data.toBranchId] }, tenantId },
      select: { id: true },
    })
    if (branches.length !== 2) {
      throw new Error('Both branches must belong to your organization.')
    }

    return prisma.$transaction(async (tx) => {
      const sourceItem = await tx.inventoryItem.findFirst({
        where: { tenantId, branchId: data.fromBranchId, productId: data.productId, locationCode: 'MAIN' },
        select: { id: true, onHandQuantity: true },
      })
      if (!sourceItem || sourceItem.onHandQuantity < data.quantity) {
        throw new Error('Not enough stock at the source branch for this transfer.')
      }

      await tx.inventoryItem.update({
        where: { id: sourceItem.id },
        data: { onHandQuantity: { decrement: data.quantity } },
      })

      const reference = await nextTransferReference(tenantId)

      await tx.inventoryMovement.create({
        data: {
          tenantId,
          branchId: data.fromBranchId,
          productId: data.productId,
          movementType: 'TRANSFER_OUT',
          quantityDelta: -data.quantity,
          reasonCode: 'inter_branch_transfer',
          referenceType: 'stock_transfer',
          metadata: { reference },
        },
      })

      const transfer = await tx.stockTransfer.create({
        data: {
          tenantId,
          fromBranchId: data.fromBranchId,
          toBranchId: data.toBranchId,
          productId: data.productId,
          reference,
          quantity: data.quantity,
          status: 'IN_TRANSIT',
          notes: data.notes ?? null,
          createdById: actorId,
        },
        select: { id: true, reference: true },
      })

      return transfer
    })
  })

export const receiveTransfer = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => z.object({ transferId: z.string().min(1) }).parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'inventory.transfer')
    const { tenantId, actorId } = scope

    return prisma.$transaction(async (tx) => {
      const transfer = await tx.stockTransfer.findFirst({
        where: { id: data.transferId, tenantId, status: 'IN_TRANSIT' },
        select: { id: true, reference: true, toBranchId: true, productId: true, quantity: true },
      })
      if (!transfer) throw new Error('In-transit transfer not found.')

      const destItem = await tx.inventoryItem.findFirst({
        where: { tenantId, branchId: transfer.toBranchId, productId: transfer.productId, locationCode: 'MAIN' },
        select: { id: true },
      })
      if (destItem) {
        await tx.inventoryItem.update({
          where: { id: destItem.id },
          data: { onHandQuantity: { increment: transfer.quantity } },
        })
      } else {
        await tx.inventoryItem.create({
          data: {
            tenantId,
            branchId: transfer.toBranchId,
            productId: transfer.productId,
            locationCode: 'MAIN',
            onHandQuantity: transfer.quantity,
          },
        })
      }

      await tx.inventoryMovement.create({
        data: {
          tenantId,
          branchId: transfer.toBranchId,
          productId: transfer.productId,
          movementType: 'TRANSFER_IN',
          quantityDelta: transfer.quantity,
          reasonCode: 'inter_branch_transfer',
          referenceType: 'stock_transfer',
          referenceId: transfer.id,
          metadata: { reference: transfer.reference },
        },
      })

      await tx.stockTransfer.update({
        where: { id: transfer.id },
        data: { status: 'RECEIVED', receivedById: actorId, receivedAt: new Date() },
      })

      return { id: transfer.id }
    })
  })

const stockCountInput = z.object({
  productId: z.string().min(1),
  countedQuantity: z.number().int().nonnegative(),
})

export const recordStockCount = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => stockCountInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'inventory.adjust')
    if (!scope.branchId) throw new Error('A branch context is required to record a count.')
    const { tenantId, branchId, actorId } = scope

    return prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findFirst({
        where: { tenantId, branchId, productId: data.productId, locationCode: 'MAIN' },
        select: { id: true, onHandQuantity: true },
      })
      const systemQuantity = item?.onHandQuantity ?? 0
      const variance = data.countedQuantity - systemQuantity

      if (item) {
        await tx.inventoryItem.update({
          where: { id: item.id },
          data: { onHandQuantity: data.countedQuantity },
        })
      } else {
        await tx.inventoryItem.create({
          data: { tenantId, branchId, productId: data.productId, locationCode: 'MAIN', onHandQuantity: data.countedQuantity },
        })
      }

      await tx.inventoryMovement.create({
        data: {
          tenantId,
          branchId,
          productId: data.productId,
          movementType: 'COUNT',
          quantityDelta: variance,
          reasonCode: 'stock_count',
        },
      })

      await tx.auditEvent.create({
        data: {
          tenantId,
          branchId,
          actorId,
          eventType: 'INVENTORY_ADJUSTED',
          entityType: 'product',
          entityId: data.productId,
          correlationId: context.correlationId,
          metadata: { systemQuantity, countedQuantity: data.countedQuantity, variance, reason: 'stock_count' },
        },
      })

      return { systemQuantity, countedQuantity: data.countedQuantity, variance }
    })
  })

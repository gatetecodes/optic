import { createServerFn } from '@tanstack/react-start'
import type { ProductType } from '@prisma/client'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { uploadDataUrlImage } from '#/infrastructure/storage/upload-image'
import { appendAuditEvent } from '#/platform/audit/service'
import { authorizeAction } from '#/platform/auth/authorize'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

function parseMoney(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0
  const n = typeof value === 'number' ? value : Number(String(value).replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) ? n : 0
}

function typeForCategory(category: string): ProductType {
  if (category === 'Lenses') return 'MADE_TO_ORDER'
  return 'STOCK'
}

function skuSeedFromName(name: string): string {
  const seed = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 24)

  return seed || 'PRODUCT'
}

async function nextGeneratedSku(tenantId: string, name: string): Promise<string> {
  const seed = skuSeedFromName(name)

  for (let attempt = 0; attempt < 500; attempt += 1) {
    const candidate = attempt === 0 ? seed : `${seed}-${attempt + 1}`
    const exists = await prisma.product.findFirst({
      where: { tenantId, sku: candidate },
      select: { id: true },
    })

    if (!exists) return candidate
  }

  throw new Error('Could not generate a unique SKU for this product.')
}

const PRODUCT_TYPES = ['STOCK', 'MADE_TO_ORDER', 'SERVICE'] as const

const createInput = z.object({
  name: z.string().trim().min(1),
  sku: z.string().trim().optional().default(''),
  category: z.string().trim().min(1),
  productType: z.enum(PRODUCT_TYPES).optional(),
  brand: z.string().trim().optional(),
  price: z.string().optional(),
  cost: z.string().optional(),
  qty: z.string().optional(),
  reorder: z.string().optional(),
  imageDataUrl: z.string().optional().nullable(),
})

export const createProduct = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => createInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'catalog.manage')
    if (!scope.branchId) throw new Error('A branch context is required to add products.')

    const imageKey = await uploadDataUrlImage('products', data.imageDataUrl)
    const price = parseMoney(data.price)
    const qty = Math.trunc(parseMoney(data.qty))
    const reorder = Math.trunc(parseMoney(data.reorder))
    const sku = data.sku || await nextGeneratedSku(scope.tenantId, data.name)

    const product = await prisma.product.create({
      data: {
        tenantId: scope.tenantId,
        sku,
        name: data.name,
        category: data.category,
        type: data.productType ?? typeForCategory(data.category),
        isActive: true,
        metadata: { price, brand: data.brand ?? null, cost: parseMoney(data.cost), imageKey },
        inventoryItems: {
          create: {
            tenantId: scope.tenantId,
            branchId: scope.branchId,
            locationCode: 'MAIN',
            onHandQuantity: qty,
            reorderPoint: reorder || null,
          },
        },
      },
      select: { id: true },
    })

    return { id: product.id }
  })

const updateInput = z.object({
  id: z.string(),
  name: z.string().trim().min(1),
  sku: z.string().trim().optional().default(''),
  category: z.string().trim().optional(),
  productType: z.enum(PRODUCT_TYPES).optional(),
  brand: z.string().trim().optional(),
  price: z.string().optional(),
  cost: z.string().optional(),
  qty: z.string().optional(),
  reorder: z.string().optional(),
  imageDataUrl: z.string().optional().nullable(),
})

export const updateProduct = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => updateInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'catalog.manage')
    if (!scope.branchId) throw new Error('A branch context is required to edit products.')

    const existing = await prisma.product.findFirst({
      where: { id: data.id, tenantId: scope.tenantId },
      select: { metadata: true, sku: true },
    })
    if (!existing) throw new Error('Product not found.')

    const prevMeta = (existing.metadata ?? {}) as Record<string, unknown>
    const imageKey = (await uploadDataUrlImage('products', data.imageDataUrl)) ?? (prevMeta.imageKey as string | undefined) ?? null
    const sku = data.sku || existing.sku

    await prisma.product.update({
      where: { id: data.id },
      data: {
        name: data.name,
        sku,
        ...(data.category ? { category: data.category } : {}),
        ...(data.productType ? { type: data.productType } : {}),
        metadata: {
          ...prevMeta,
          price: parseMoney(data.price),
          cost: parseMoney(data.cost),
          brand: data.brand ?? null,
          imageKey,
        },
      },
    })

    const qty = Math.trunc(parseMoney(data.qty))
    const reorder = Math.trunc(parseMoney(data.reorder))
    await prisma.inventoryItem.updateMany({
      where: { tenantId: scope.tenantId, branchId: scope.branchId, productId: data.id, locationCode: 'MAIN' },
      data: { onHandQuantity: qty, reorderPoint: reorder || null },
    })

    return { id: data.id }
  })

export const deleteProduct = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => z.object({ id: z.string() }).parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'catalog.manage')
    // Soft delete: products may be referenced by historical orders.
    await prisma.product.updateMany({
      where: { id: data.id, tenantId: scope.tenantId },
      data: { isActive: false },
    })
    return { ok: true }
  })

export const adjustStock = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) =>
    z.object({ id: z.string(), delta: z.number().int(), reason: z.string().optional() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'inventory.adjust')
    if (!scope.branchId) throw new Error('A branch context is required to adjust stock.')

    const item = await prisma.inventoryItem.findFirst({
      where: { tenantId: scope.tenantId, branchId: scope.branchId, productId: data.id, locationCode: 'MAIN' },
      select: { id: true, onHandQuantity: true },
    })
    if (!item) throw new Error('Inventory item not found.')

    const next = Math.max(0, item.onHandQuantity + data.delta)
    await prisma.inventoryItem.update({ where: { id: item.id }, data: { onHandQuantity: next } })
    await prisma.inventoryMovement.create({
      data: {
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        productId: data.id,
        movementType: 'ADJUSTMENT',
        quantityDelta: data.delta,
        reasonCode: data.reason ?? 'manual',
      },
    })
    await appendAuditEvent({
      eventType: 'INVENTORY_ADJUSTED',
      entityType: 'product',
      entityId: data.id,
      actorId: context.session?.userId,
      tenantId: scope.tenantId,
      branchId: scope.branchId,
      correlationId: context.correlationId,
      metadata: { delta: data.delta, reason: data.reason ?? 'manual' },
    })

    return { onHandQuantity: next }
  })

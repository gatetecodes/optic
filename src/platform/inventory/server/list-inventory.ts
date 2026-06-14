import { createServerFn } from '@tanstack/react-start'

import { prisma } from '#/infrastructure/db/client'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock'

export interface InventoryRow {
  id: string
  sku: string
  name: string
  brand: string
  category: string
  price: number | null
  quantity: number
  reorderPoint: number | null
  status: StockStatus
  imageUrl: string | null
}

export interface InventoryResult {
  rows: InventoryRow[]
  summary: { totalSkus: number; inStock: number; lowStock: number; outOfStock: number }
}

function stockStatus(onHand: number, reorder: number | null): StockStatus {
  if (onHand <= 0) return 'out_of_stock'
  if (reorder !== null && onHand <= reorder) return 'low_stock'
  return 'in_stock'
}

export const listInventory = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }): Promise<InventoryResult> => {
    const empty: InventoryResult = {
      rows: [],
      summary: { totalSkus: 0, inStock: 0, lowStock: 0, outOfStock: 0 },
    }
    const scope = await resolveDataScope(context)
    if (!scope || !scope.branchId) return empty

    const products = await prisma.product.findMany({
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
    })

    const rows: InventoryRow[] = products.map((product) => {
      const onHand = product.inventoryItems.reduce((sum, item) => sum + item.onHandQuantity, 0)
      const reorderPoint = product.inventoryItems.at(0)?.reorderPoint ?? null
      const metadata = (product.metadata ?? {}) as { price?: number; brand?: string; imageKey?: string }
      return {
        id: product.id,
        sku: product.sku,
        name: product.name,
        brand: metadata.brand ?? product.name.split(' ')[0],
        category: product.category,
        price: metadata.price ?? null,
        quantity: onHand,
        reorderPoint,
        status: stockStatus(onHand, reorderPoint),
        imageUrl: metadata.imageKey ? `/media/${metadata.imageKey}` : null,
      }
    })

    return {
      rows,
      summary: {
        totalSkus: rows.length,
        inStock: rows.filter((r) => r.status === 'in_stock').length,
        lowStock: rows.filter((r) => r.status === 'low_stock').length,
        outOfStock: rows.filter((r) => r.status === 'out_of_stock').length,
      },
    }
  })

import { createServerFn } from '@tanstack/react-start'

import { inventoryQuerySchema } from '#/features/inventory/query-schema'
import { prisma } from '#/infrastructure/db/client'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'
import {
  includesSearchValue,
  normalizeSearchTerm,
  paginateArray,
} from '#/shared/lib/list-query'
import type { PaginatedListResult } from '#/shared/lib/list-query'

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock'

export interface InventoryRow {
  id: string
  sku: string
  name: string
  brand: string
  category: string
  productType: string
  price: number | null
  cost: number | null
  quantity: number
  reorderPoint: number | null
  status: StockStatus
  imageUrl: string | null
  lastEditedAt: string
}

export interface InventoryResult extends PaginatedListResult<InventoryRow> {
  summary: { totalSkus: number; inStock: number; lowStock: number; outOfStock: number }
}

export interface InventoryTransferProductOption {
  id: string
  name: string
  quantity: number
}

function stockStatus(onHand: number, reorder: number | null): StockStatus {
  if (onHand <= 0) return 'out_of_stock'
  if (reorder !== null && onHand <= reorder) return 'low_stock'
  return 'in_stock'
}

async function getInventoryRows(tenantId: string, branchId: string): Promise<InventoryRow[]> {
  const products = await prisma.product.findMany({
    where: { tenantId, isActive: true },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      sku: true,
      name: true,
      category: true,
      type: true,
      updatedAt: true,
      metadata: true,
      inventoryItems: {
        where: { branchId },
        select: { onHandQuantity: true, reorderPoint: true, updatedAt: true },
      },
    },
  })

  return products.map((product) => {
    const onHand = product.inventoryItems.reduce((sum, item) => sum + item.onHandQuantity, 0)
    const reorderPoint = product.inventoryItems.at(0)?.reorderPoint ?? null
    const inventoryUpdatedAt = product.inventoryItems.reduce<Date | null>((latest, item) => {
      if (!latest || item.updatedAt > latest) return item.updatedAt
      return latest
    }, null)
    const lastEditedAt = inventoryUpdatedAt && inventoryUpdatedAt > product.updatedAt
      ? inventoryUpdatedAt
      : product.updatedAt
    const metadata = (product.metadata ?? {}) as { price?: number; cost?: number; brand?: string; imageKey?: string }

    return {
      id: product.id,
      sku: product.sku,
      name: product.name,
      brand: metadata.brand ?? product.name.split(' ')[0],
      category: product.category,
      productType: product.type,
      price: metadata.price ?? null,
      cost: metadata.cost ?? null,
      quantity: onHand,
      reorderPoint,
      status: stockStatus(onHand, reorderPoint),
      imageUrl: metadata.imageKey ? `/media/${metadata.imageKey}` : null,
      lastEditedAt: lastEditedAt.toISOString(),
    }
  })
}

export const listInventory = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => inventoryQuerySchema.parse(input))
  .handler(async ({ context, data }): Promise<InventoryResult> => {
    const empty: InventoryResult = {
      rows: [],
      total: 0,
      page: data.page,
      pageSize: data.pageSize,
      summary: { totalSkus: 0, inStock: 0, lowStock: 0, outOfStock: 0 },
    }
    const scope = await resolveDataScope(context)
    if (!scope?.branchId) return empty

    const rows = await getInventoryRows(scope.tenantId, scope.branchId)

    const summary = {
      totalSkus: rows.length,
      inStock: rows.filter((r) => r.status === 'in_stock').length,
      lowStock: rows.filter((r) => r.status === 'low_stock').length,
      outOfStock: rows.filter((r) => r.status === 'out_of_stock').length,
    }

    const search = normalizeSearchTerm(data.search)
    const filteredRows = rows.filter((row) => {
      const matchesSearch = includesSearchValue([row.name, row.sku, row.brand, row.category], search)
      const matchesCategory = data.category === 'All' || row.category === data.category
      const matchesStatus = data.statusFilter === 'all' || row.status === data.statusFilter

      return matchesSearch && matchesCategory && matchesStatus
    })

    const sortedRows = [...filteredRows].sort((left, right) => {
      const direction = data.sortDirection === 'desc' ? -1 : 1

      switch (data.sortBy) {
        case 'name':
          return left.name.localeCompare(right.name) * direction
        case 'price':
          return ((left.price ?? 0) - (right.price ?? 0)) * direction
        case 'quantity':
          return (left.quantity - right.quantity) * direction
        case 'lastEditedAt':
        default:
          return (new Date(left.lastEditedAt).getTime() - new Date(right.lastEditedAt).getTime()) * direction
      }
    })

    const paginated = paginateArray(sortedRows, data.page, data.pageSize)

    return {
      ...paginated,
      summary,
    }
  })

export const listInventoryTransferProducts = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }): Promise<InventoryTransferProductOption[]> => {
    const scope = await resolveDataScope(context)
    if (!scope?.branchId) return []

    const rows = await getInventoryRows(scope.tenantId, scope.branchId)

    return rows
      .map((row) => ({
        id: row.id,
        name: row.name,
        quantity: row.quantity,
      }))
      .sort((left, right) => left.name.localeCompare(right.name))
  })

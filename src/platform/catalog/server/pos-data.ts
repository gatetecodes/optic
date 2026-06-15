import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { posCatalogQuerySchema } from '#/features/pos/query-schema'
import { prisma } from '#/infrastructure/db/client'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'
import {
  includesSearchValue,
  normalizeSearchTerm,
  paginateArray,
} from '#/shared/lib/list-query'
import type { PaginatedListResult } from '#/shared/lib/list-query'

export interface PosProduct {
  id: string
  sku: string
  name: string
  category: string
  price: number
  productType: 'STOCK' | 'SERVICE' | 'BUNDLE' | 'MADE_TO_ORDER'
  prescriptionPolicy: 'REQUIRED' | 'OPTIONAL' | 'NOT_APPLICABLE'
  opticalMetadata: {
    productFamily: string | null
    isFrame: boolean
    isLens: boolean
    requiresMeasurements: boolean
    configurableOptions: string[]
  } | null
  inStock: number
  outOfStock: boolean
  imageUrl: string | null
}

export interface PosCustomer {
  id: string
  code: string | null
  name: string
  initials: string
  phone: string | null
  email: string | null
  tier: string | null
}

export interface PosProductListResult extends PaginatedListResult<PosProduct> {}

export const listPosProducts = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => posCatalogQuerySchema.parse(input))
  .handler(async ({ context, data }): Promise<PosProductListResult> => {
    const scope = await resolveDataScope(context)
    if (!scope) {
      return {
        rows: [],
        total: 0,
        page: data.page,
        pageSize: data.pageSize,
      }
    }

    const products = await prisma.product.findMany({
      where: { tenantId: scope.tenantId, isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        sku: true,
        name: true,
        category: true,
        type: true,
        metadata: true,
        opticalMetadata: true,
        prescriptionPolicy: true,
        inventoryItems: scope.branchId
          ? { where: { branchId: scope.branchId }, select: { onHandQuantity: true } }
          : false,
      },
    })

    const rows = products.map((product) => {
      const metadata = (product.metadata ?? {}) as { price?: number; imageKey?: string }
      const opticalMetadata = (product.opticalMetadata ?? {}) as {
        productFamily?: string
        isFrame?: boolean
        isLens?: boolean
        requiresMeasurements?: boolean
        configurableOptions?: string[]
      }
      const inStock = product.inventoryItems.reduce(
        (sum: number, item: { onHandQuantity: number }) => sum + item.onHandQuantity,
        0,
      )
      return {
        id: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category,
        price: metadata.price ?? 0,
        productType: product.type,
        prescriptionPolicy: product.prescriptionPolicy,
        opticalMetadata: product.opticalMetadata
          ? {
              productFamily: opticalMetadata.productFamily ?? null,
              isFrame: opticalMetadata.isFrame ?? false,
              isLens: opticalMetadata.isLens ?? false,
              requiresMeasurements: opticalMetadata.requiresMeasurements ?? false,
              configurableOptions: opticalMetadata.configurableOptions ?? [],
            }
          : null,
        inStock,
        outOfStock: inStock <= 0,
        imageUrl: metadata.imageKey ? `/media/${metadata.imageKey}` : null,
      }
    })

    const search = normalizeSearchTerm(data.search)
    const filteredRows = rows.filter((row) => {
      const matchesSearch = includesSearchValue([row.name, row.sku, row.category], search)
      const matchesCategory = data.category === 'All' || row.category === data.category
      const matchesAvailability =
        data.availability === 'all' ||
        (data.availability === 'in_stock' ? row.inStock > 0 : row.outOfStock)

      return matchesSearch && matchesCategory && matchesAvailability
    })

    const sortedRows = [...filteredRows].sort((left, right) => {
      const direction = data.sortDirection === 'desc' ? -1 : 1

      switch (data.sortBy) {
        case 'price':
          return (left.price - right.price) * direction
        case 'stock':
          return (left.inStock - right.inStock) * direction
        case 'name':
        default:
          return left.name.localeCompare(right.name) * direction
      }
    })

    return paginateArray(sortedRows, data.page, data.pageSize)
  })

export const searchPosCustomers = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => z.object({ query: z.string() }).parse(input))
  .handler(async ({ context, data }): Promise<PosCustomer[]> => {
    const scope = await resolveDataScope(context)
    if (!scope) return []

    const query = data.query.trim()
    const customers = await prisma.customer.findMany({
      where: {
        tenantId: scope.tenantId,
        deletedAt: null,
        ...(query
          ? {
              OR: [
                { firstName: { contains: query, mode: 'insensitive' } },
                { lastName: { contains: query, mode: 'insensitive' } },
                { phone: { contains: query } },
                { email: { contains: query, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ lastName: 'asc' }],
      take: 8,
      select: { id: true, code: true, firstName: true, lastName: true, phone: true, email: true, opticalProfile: true },
    })

    return customers.map((customer) => {
      const profile = (customer.opticalProfile ?? {}) as { tier?: string }
      return {
        id: customer.id,
        code: customer.code,
        name: `${customer.firstName} ${customer.lastName}`,
        initials: `${customer.firstName.at(0) ?? ''}${customer.lastName.at(0) ?? ''}`.toUpperCase(),
        phone: customer.phone,
        email: customer.email,
        tier: profile.tier ?? null,
      }
    })
  })

export const getPosCustomerById = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => z.object({ id: z.string() }).parse(input))
  .handler(async ({ context, data }): Promise<PosCustomer | null> => {
    const scope = await resolveDataScope(context)
    if (!scope) return null

    const customer = await prisma.customer.findFirst({
      where: { id: data.id, tenantId: scope.tenantId, deletedAt: null },
      select: { id: true, code: true, firstName: true, lastName: true, phone: true, email: true, opticalProfile: true },
    })

    if (!customer) return null

    const profile = (customer.opticalProfile ?? {}) as { tier?: string }
    return {
      id: customer.id,
      code: customer.code,
      name: `${customer.firstName} ${customer.lastName}`,
      initials: `${customer.firstName.at(0) ?? ''}${customer.lastName.at(0) ?? ''}`.toUpperCase(),
      phone: customer.phone,
      email: customer.email,
      tier: profile.tier ?? null,
    }
  })

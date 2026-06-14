import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

export interface PosProduct {
  id: string
  sku: string
  name: string
  category: string
  price: number
  prescriptionPolicy: 'REQUIRED' | 'OPTIONAL' | 'NOT_APPLICABLE'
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

export const listPosProducts = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }): Promise<PosProduct[]> => {
    const scope = await resolveDataScope(context)
    if (!scope) return []

    const products = await prisma.product.findMany({
      where: { tenantId: scope.tenantId, isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        sku: true,
        name: true,
        category: true,
        metadata: true,
        prescriptionPolicy: true,
        inventoryItems: scope.branchId
          ? { where: { branchId: scope.branchId }, select: { onHandQuantity: true } }
          : false,
      },
    })

    return products.map((product) => {
      const metadata = (product.metadata ?? {}) as { price?: number; imageKey?: string }
      const inStock = (product.inventoryItems || []).reduce(
        (sum: number, item: { onHandQuantity: number }) => sum + item.onHandQuantity,
        0,
      )
      return {
        id: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category,
        price: metadata.price ?? 0,
        prescriptionPolicy: product.prescriptionPolicy,
        inStock,
        outOfStock: inStock <= 0,
        imageUrl: metadata.imageKey ? `/media/${metadata.imageKey}` : null,
      }
    })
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

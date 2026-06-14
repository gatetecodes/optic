import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { authorizeAction } from '#/platform/auth/authorize'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

const LAB_STATUSES = [
  'AWAITING_STOCK',
  'IN_LAB',
  'QUALITY_CHECK',
  'READY_FOR_PICKUP',
  'REMAKE_IN_PROGRESS',
  'DELIVERED',
] as const

export const updateLabStage = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) =>
    z.object({ id: z.string(), status: z.enum(LAB_STATUSES) }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'optical.lab.manage')

    await prisma.labWorkOrder.updateMany({
      where: {
        id: data.id,
        tenantId: scope.tenantId,
        ...(scope.branchIds.length ? { branchId: { in: scope.branchIds } } : {}),
      },
      data: {
        status: data.status,
        readyAt: data.status === 'READY_FOR_PICKUP' ? new Date() : undefined,
      },
    })

    return { id: data.id, status: data.status }
  })

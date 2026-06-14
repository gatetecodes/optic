import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { authorizeAction } from '#/platform/auth/authorize'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

async function nextPatientCode(tenantId: string): Promise<string> {
  const count = await prisma.customer.count({ where: { tenantId } })
  // Find a free PT-#### starting just after the current count.
  for (let n = count + 1; n < count + 1000; n += 1) {
    const code = `PT-${String(n).padStart(4, '0')}`
    const exists = await prisma.customer.findFirst({ where: { tenantId, code }, select: { id: true } })
    if (!exists) return code
  }
  return `PT-${Date.now()}`
}

const createInput = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  dob: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().trim().optional(),
  district: z.string().trim().optional(),
  nid: z.string().trim().optional(),
  tier: z.string().trim().optional(),
})

export const createCustomer = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => createInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'customer.manage')

    const code = await nextPatientCode(scope.tenantId)
    const customer = await prisma.customer.create({
      data: {
        tenantId: scope.tenantId,
        preferredBranchId: scope.branchId,
        code,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email || null,
        phone: data.phone || null,
        communicationConsent: true,
        opticalProfile: {
          tier: data.tier ?? 'Silver',
          district: data.district ?? null,
          nid: data.nid ?? null,
          dob: data.dob ?? null,
        },
      },
      select: { id: true, code: true },
    })

    return customer
  })

const updateInput = z.object({
  id: z.string(),
  name: z.string().trim().min(1),
  dob: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().trim().optional(),
  district: z.string().trim().optional(),
  tier: z.string().trim().optional(),
})

export const updateCustomer = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => updateInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'customer.manage')

    const existing = await prisma.customer.findFirst({
      where: { id: data.id, tenantId: scope.tenantId },
      select: { opticalProfile: true },
    })
    if (!existing) throw new Error('Customer not found.')

    const [firstName, ...rest] = data.name.trim().split(/\s+/)
    const lastName = rest.join(' ') || ''
    const prevProfile = (existing.opticalProfile ?? {}) as Record<string, unknown>

    await prisma.customer.update({
      where: { id: data.id },
      data: {
        firstName,
        lastName,
        email: data.email || null,
        phone: data.phone || null,
        opticalProfile: {
          ...prevProfile,
          tier: data.tier ?? prevProfile.tier ?? 'Silver',
          district: data.district ?? prevProfile.district ?? null,
          dob: data.dob || null,
        },
      },
    })

    return { id: data.id }
  })

export const addCustomerNote = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => z.object({ customerId: z.string(), note: z.string().trim().min(1) }).parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'customer.manage')
    if (!scope.branchId) throw new Error('A branch context is required to add notes.')

    await prisma.serviceEvent.create({
      data: {
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        customerId: data.customerId,
        actorId: context.session?.userId ?? null,
        eventType: 'FOLLOW_UP',
        notes: data.note,
      },
    })

    return { ok: true }
  })

import { Prisma } from '@prisma/client'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { buildAuditPayload } from '#/platform/audit/service'
import { authorizeAction } from '#/platform/auth/authorize'
import { nextPatientCode } from '#/platform/customers/server/customer-code'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'
import { appointmentPayloadSchema } from '#/verticals/optical/contracts'

export interface AppointmentListRow {
  id: string
  customerId: string
  customerName: string
  phone: string | null
  appointmentType: 'CONSULTATION' | 'PICKUP' | 'SERVICE' | 'WALK_IN'
  status: 'SCHEDULED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'
  startsAt: string
  endsAt: string | null
  notes: string | null
  staffName: string | null
}

const appointmentQuerySchema = z.object({
  search: z.string().default(''),
  status: z.enum(['all', 'SCHEDULED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).default('all'),
  type: z.enum(['all', 'CONSULTATION', 'PICKUP', 'SERVICE', 'WALK_IN']).default('all'),
})

const updateAppointmentInput = appointmentPayloadSchema.partial().extend({
  id: z.string().min(1),
})

const appointmentLifecycleInput = z.object({
  id: z.string().min(1),
  notes: z.string().trim().max(4000).optional().nullable(),
})

const createWalkInVisitInput = z.object({
  customerId: z.string().optional().nullable(),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  phone: z.string().trim().optional().nullable(),
  email: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
})

function toNullableJsonInput(
  value: Record<string, unknown> | null | undefined,
): Prisma.NullableJsonNullValueInput | Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined
  if (value === null) return Prisma.JsonNull
  return value as Prisma.InputJsonValue
}

function appointmentRow(appointment: {
  id: string
  customerId: string
  appointmentType: 'CONSULTATION' | 'PICKUP' | 'SERVICE' | 'WALK_IN'
  status: 'SCHEDULED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'
  startsAt: Date
  endsAt: Date | null
  notes: string | null
  staff: { displayName: string } | null
  customer: { firstName: string; lastName: string; phone: string | null }
}): AppointmentListRow {
  return {
    id: appointment.id,
    customerId: appointment.customerId,
    customerName: `${appointment.customer.firstName} ${appointment.customer.lastName}`,
    phone: appointment.customer.phone,
    appointmentType: appointment.appointmentType,
    status: appointment.status,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt?.toISOString() ?? null,
    notes: appointment.notes,
    staffName: appointment.staff?.displayName ?? null,
  }
}

export const listAppointments = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => appointmentQuerySchema.parse(input))
  .handler(async ({ context, data }): Promise<AppointmentListRow[]> => {
    const scope = await resolveDataScope(context)
    if (!scope) return []

    const appointments = await prisma.appointment.findMany({
      where: {
        tenantId: scope.tenantId,
        ...(scope.branchIds.length ? { branchId: { in: scope.branchIds } } : {}),
        ...(data.status === 'all' ? {} : { status: data.status }),
        ...(data.type === 'all' ? {} : { appointmentType: data.type }),
        ...(data.search.trim()
          ? {
              customer: {
                OR: [
                  { firstName: { contains: data.search.trim(), mode: 'insensitive' } },
                  { lastName: { contains: data.search.trim(), mode: 'insensitive' } },
                  { phone: { contains: data.search.trim() } },
                ],
              },
            }
          : {}),
      },
      orderBy: [{ startsAt: 'asc' }],
      select: {
        id: true,
        customerId: true,
        appointmentType: true,
        status: true,
        startsAt: true,
        endsAt: true,
        notes: true,
        staff: { select: { displayName: true } },
        customer: { select: { firstName: true, lastName: true, phone: true } },
      },
    })

    return appointments.map(appointmentRow)
  })

export const createAppointment = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => appointmentPayloadSchema.parse(input))
  .handler(async ({ context, data }): Promise<AppointmentListRow> => {
    const scope = await authorizeAction(context, 'customer.manage')
    if (!scope.branchId) {
      throw new Error('A branch context is required to create appointments.')
    }

    const appointment = await prisma.appointment.create({
      data: {
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        customerId: data.customerId,
        staffId: data.staffId ?? null,
        createdById: context.session?.userId ?? null,
        appointmentType: data.appointmentType,
        status: 'SCHEDULED',
        startsAt: new Date(data.startsAt),
        endsAt: data.endsAt ? new Date(data.endsAt) : null,
        notes: data.notes ?? null,
        intakeMetadata: toNullableJsonInput(data.intakeMetadata),
      },
      select: {
        id: true,
        customerId: true,
        appointmentType: true,
        status: true,
        startsAt: true,
        endsAt: true,
        notes: true,
        staff: { select: { displayName: true } },
        customer: { select: { firstName: true, lastName: true, phone: true } },
      },
    })

    await prisma.auditEvent.create({
      data: buildAuditPayload({
        eventType: 'APPOINTMENT_CREATED',
        entityType: 'appointment',
        entityId: appointment.id,
        actorId: context.session?.userId,
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        correlationId: context.correlationId,
        metadata: {
          customerId: appointment.customerId,
          appointmentType: appointment.appointmentType,
        },
      }),
    })

    return appointmentRow(appointment)
  })

export const updateAppointment = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => updateAppointmentInput.parse(input))
  .handler(async ({ context, data }): Promise<AppointmentListRow> => {
    const scope = await authorizeAction(context, 'customer.manage')
    if (!scope.branchId) {
      throw new Error('A branch context is required to update appointments.')
    }

    const appointment = await prisma.appointment.update({
      where: { id: data.id },
      data: {
        customerId: data.customerId ?? undefined,
        staffId: data.staffId === undefined ? undefined : data.staffId ?? null,
        appointmentType: data.appointmentType ?? undefined,
        startsAt: data.startsAt ? new Date(data.startsAt) : undefined,
        endsAt: data.endsAt === undefined ? undefined : data.endsAt ? new Date(data.endsAt) : null,
        notes: data.notes === undefined ? undefined : data.notes ?? null,
        intakeMetadata: toNullableJsonInput(data.intakeMetadata),
      },
      select: {
        id: true,
        customerId: true,
        appointmentType: true,
        status: true,
        startsAt: true,
        endsAt: true,
        notes: true,
        staff: { select: { displayName: true } },
        customer: { select: { firstName: true, lastName: true, phone: true } },
      },
    })

    return appointmentRow(appointment)
  })

export const checkInAppointment = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => appointmentLifecycleInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'customer.manage')

    const appointment = await prisma.appointment.update({
      where: { id: data.id },
      data: {
        status: 'CHECKED_IN',
        checkInAt: new Date(),
        notes: data.notes === undefined ? undefined : data.notes ?? null,
      },
      select: { id: true, customerId: true, appointmentType: true },
    })

    await prisma.auditEvent.create({
      data: buildAuditPayload({
        eventType: 'APPOINTMENT_CHECKED_IN',
        entityType: 'appointment',
        entityId: appointment.id,
        actorId: context.session?.userId,
        tenantId: scope.tenantId,
        branchId: scope.branchId ?? undefined,
        correlationId: context.correlationId,
        metadata: {
          customerId: appointment.customerId,
          appointmentType: appointment.appointmentType,
        },
      }),
    })

    return { ok: true }
  })

export const completeAppointment = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => appointmentLifecycleInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'customer.manage')
    if (!scope.branchId) {
      throw new Error('A branch context is required to complete appointments.')
    }

    const appointment = await prisma.appointment.update({
      where: { id: data.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        notes: data.notes === undefined ? undefined : data.notes ?? null,
      },
      select: {
        id: true,
        customerId: true,
        appointmentType: true,
        notes: true,
      },
    })

    await prisma.serviceEvent.create({
      data: {
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        customerId: appointment.customerId,
        actorId: context.session?.userId ?? null,
        eventType: 'FOLLOW_UP',
        notes: appointment.notes ?? `Appointment completed (${appointment.appointmentType.toLowerCase()}).`,
        outcome: 'completed',
      },
    })

    await prisma.auditEvent.create({
      data: buildAuditPayload({
        eventType: 'APPOINTMENT_COMPLETED',
        entityType: 'appointment',
        entityId: appointment.id,
        actorId: context.session?.userId,
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        correlationId: context.correlationId,
        metadata: {
          customerId: appointment.customerId,
          appointmentType: appointment.appointmentType,
        },
      }),
    })

    return { ok: true }
  })

export const cancelAppointment = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => appointmentLifecycleInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'customer.manage')

    const appointment = await prisma.appointment.update({
      where: { id: data.id },
      data: {
        status: 'CANCELLED',
        notes: data.notes === undefined ? undefined : data.notes ?? null,
      },
      select: { id: true, customerId: true, appointmentType: true },
    })

    await prisma.auditEvent.create({
      data: buildAuditPayload({
        eventType: 'APPOINTMENT_CANCELLED',
        entityType: 'appointment',
        entityId: appointment.id,
        actorId: context.session?.userId,
        tenantId: scope.tenantId,
        branchId: scope.branchId ?? undefined,
        correlationId: context.correlationId,
        metadata: {
          customerId: appointment.customerId,
          appointmentType: appointment.appointmentType,
        },
      }),
    })

    return { ok: true }
  })

export const noShowAppointment = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => appointmentLifecycleInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'customer.manage')

    const appointment = await prisma.appointment.update({
      where: { id: data.id },
      data: {
        status: 'NO_SHOW',
        notes: data.notes === undefined ? undefined : data.notes ?? null,
      },
      select: { id: true, customerId: true, appointmentType: true },
    })

    await prisma.auditEvent.create({
      data: buildAuditPayload({
        eventType: 'APPOINTMENT_NO_SHOW',
        entityType: 'appointment',
        entityId: appointment.id,
        actorId: context.session?.userId,
        tenantId: scope.tenantId,
        branchId: scope.branchId ?? undefined,
        correlationId: context.correlationId,
        metadata: {
          customerId: appointment.customerId,
          appointmentType: appointment.appointmentType,
        },
      }),
    })

    return { ok: true }
  })

export const createWalkInVisit = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => createWalkInVisitInput.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'customer.manage')
    if (!scope.branchId) {
      throw new Error('A branch context is required to create walk-in visits.')
    }
    const branchId = scope.branchId

    return prisma.$transaction(async (tx) => {
      let customerId = data.customerId ?? null

      if (!customerId) {
        const code = await nextPatientCode(tx, scope.tenantId)
        const customer = await tx.customer.create({
          data: {
            tenantId: scope.tenantId,
            preferredBranchId: scope.branchId,
            code,
            firstName: data.firstName,
            lastName: data.lastName,
            phone: data.phone ?? undefined,
            email: data.email ?? undefined,
            communicationConsent: true,
            opticalProfile: {
              tier: 'Silver',
            },
          },
          select: { id: true },
        })
        customerId = customer.id
      }
      if (!customerId) {
        throw new Error('Walk-in customer could not be created.')
      }
      const resolvedCustomerId = customerId

      const appointment = await tx.appointment.create({
        data: {
          tenantId: scope.tenantId,
          branchId,
          customerId: resolvedCustomerId,
          createdById: context.session?.userId ?? null,
          appointmentType: 'WALK_IN',
          status: 'CHECKED_IN',
          startsAt: new Date(),
          checkInAt: new Date(),
          notes: data.notes ?? undefined,
        },
        select: {
          id: true,
          customerId: true,
          appointmentType: true,
          status: true,
          startsAt: true,
          endsAt: true,
          notes: true,
          staff: { select: { displayName: true } },
          customer: { select: { firstName: true, lastName: true, phone: true } },
        },
      })

      await tx.auditEvent.create({
        data: buildAuditPayload({
          eventType: 'APPOINTMENT_CREATED',
          entityType: 'appointment',
          entityId: appointment.id,
          actorId: context.session?.userId,
          tenantId: scope.tenantId,
          branchId,
          correlationId: context.correlationId,
          metadata: {
            customerId: appointment.customerId,
            appointmentType: appointment.appointmentType,
            walkIn: true,
          },
        }),
      })

      return appointmentRow(appointment)
    })
  })

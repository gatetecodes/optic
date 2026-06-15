import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { customersQuerySchema } from '#/features/customers/query-schema'
import { prisma } from '#/infrastructure/db/client'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'
import {
  includesSearchValue,
  normalizeSearchTerm,
  paginateArray,
} from '#/shared/lib/list-query'
import type { PaginatedListResult } from '#/shared/lib/list-query'

export interface CustomerListItem {
  id: string
  code: string | null
  name: string
  initials: string
  email: string | null
  phone: string | null
  tier: string | null
  district: string | null
  dob: string | null
  lastVisit: string | null
  orderCount: number
}

function initials(first: string, last: string) {
  return `${first.at(0) ?? ''}${last.at(0) ?? ''}`.toUpperCase() || '?'
}

export interface CustomerListResult extends PaginatedListResult<CustomerListItem> {}

export const listCustomers = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => customersQuerySchema.parse(input))
  .handler(async ({ context, data }): Promise<CustomerListResult> => {
    const scope = await resolveDataScope(context)
    if (!scope) {
      return {
        rows: [],
        total: 0,
        page: data.page,
        pageSize: data.pageSize,
      }
    }

    const customers = await prisma.customer.findMany({
      where: { tenantId: scope.tenantId, deletedAt: null },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        code: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        opticalProfile: true,
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { createdAt: true },
        },
        _count: { select: { orders: true } },
      },
    })

    const rows = customers.map((customer) => {
      const profile = (customer.opticalProfile ?? {}) as { tier?: string; district?: string; dob?: string }
      return {
        id: customer.id,
        code: customer.code,
        name: `${customer.firstName} ${customer.lastName}`,
        initials: initials(customer.firstName, customer.lastName),
        email: customer.email,
        phone: customer.phone,
        tier: profile.tier ?? null,
        district: profile.district ?? null,
        dob: profile.dob ?? null,
        lastVisit: customer.orders.at(0)?.createdAt.toISOString() ?? null,
        orderCount: customer._count.orders,
      }
    })

    const search = normalizeSearchTerm(data.search)
    const filteredRows = rows.filter((row) =>
      includesSearchValue([row.name, row.email, row.phone, row.code], search),
    )

    const sortedRows = [...filteredRows].sort((left, right) => {
      const direction = data.sortDirection === 'desc' ? -1 : 1

      switch (data.sortBy) {
        case 'lastVisit':
          return (
            (new Date(left.lastVisit ?? 0).getTime() - new Date(right.lastVisit ?? 0).getTime()) *
            direction
          )
        case 'orderCount':
          return (left.orderCount - right.orderCount) * direction
        case 'name':
        default:
          return left.name.localeCompare(right.name) * direction
      }
    })

    return paginateArray(sortedRows, data.page, data.pageSize)
  })

export interface PrescriptionRow {
  id: string
  version: number
  date: string
  expiresAt: string | null
  sourceType: 'PAPER' | 'EXTERNAL' | 'INTERNAL'
  notes: string | null
  od_sph: string
  od_cyl: string
  od_axis: string
  od_add: string
  os_sph: string
  os_cyl: string
  os_axis: string
  os_add: string
  pd: string
  attachment: {
    id: string
    fileName: string
    mimeType: string
    url: string
    uploadedAt: string
  } | null
}

export interface CustomerOrderRow {
  id: string
  orderNumber: string
  status: string
  total: number
  paid: number
  balance: number
  refundableAmount: number
  date: string
}

export interface CustomerNoteRow {
  id: string
  text: string
  date: string
}

export interface MeasurementSummaryRow {
  id: string
  measurementType: string
  capturedAt: string
  capturedBy: string | null
  values: Record<string, string>
}

export interface ServiceHistoryRow {
  id: string
  eventType: string
  outcome: string | null
  notes: string | null
  rootCause: string | null
  date: string
}

export interface CustomerAppointmentRow {
  id: string
  appointmentType: string
  status: string
  startsAt: string
  endsAt: string | null
  notes: string | null
}

export interface CustomerDetail {
  id: string
  code: string | null
  name: string
  email: string | null
  phone: string | null
  tier: string | null
  district: string | null
  dob: string | null
  prescriptions: PrescriptionRow[]
  measurements: MeasurementSummaryRow[]
  orders: CustomerOrderRow[]
  notes: CustomerNoteRow[]
  serviceHistory: ServiceHistoryRow[]
  appointments: CustomerAppointmentRow[]
}

function eyeField(eye: unknown, key: string): string {
  const value = (eye ?? {}) as Record<string, unknown>
  const field = value[key]
  if (field === undefined || field === null) return '—'
  return typeof field === 'string' || typeof field === 'number' ? String(field) : '—'
}

export const getCustomerDetail = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => z.object({ customerId: z.string() }).parse(input))
  .handler(async ({ context, data }): Promise<CustomerDetail | null> => {
    const scope = await resolveDataScope(context)
    if (!scope) return null

    const customer = await prisma.customer.findFirst({
      where: { id: data.customerId, tenantId: scope.tenantId, deletedAt: null },
      select: {
        id: true,
        code: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        opticalProfile: true,
        prescriptions: {
          orderBy: { version: 'desc' },
          select: {
            id: true,
            version: true,
            effectiveDate: true,
            expiresAt: true,
            leftEye: true,
            rightEye: true,
            sourceType: true,
            notes: true,
            attachment: {
              select: {
                id: true,
                fileName: true,
                mimeType: true,
                storageKey: true,
                uploadedAt: true,
              },
            },
          },
        },
        measurements: {
          orderBy: { capturedAt: 'desc' },
          take: 12,
          select: {
            id: true,
            measurementType: true,
            capturedAt: true,
            values: true,
            capturedBy: { select: { displayName: true } },
          },
        },
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            orderNumber: true,
            status: true,
            totalAmount: true,
            balanceAmount: true,
            createdAt: true,
            payments: {
              select: { amount: true, status: true },
            },
            refunds: {
              select: { amount: true },
            },
          },
        },
        serviceEvents: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            eventType: true,
            outcome: true,
            notes: true,
            rootCause: true,
            createdAt: true,
          },
        },
        appointments: {
          orderBy: { startsAt: 'desc' },
          take: 10,
          select: {
            id: true,
            appointmentType: true,
            status: true,
            startsAt: true,
            endsAt: true,
            notes: true,
          },
        },
      },
    })

    if (!customer) return null

    const profile = (customer.opticalProfile ?? {}) as { tier?: string; district?: string; dob?: string }

    return {
      id: customer.id,
      code: customer.code,
      name: `${customer.firstName} ${customer.lastName}`,
      email: customer.email,
      phone: customer.phone,
      tier: profile.tier ?? null,
      district: profile.district ?? null,
      dob: profile.dob ?? null,
      prescriptions: customer.prescriptions.map((rx) => ({
        id: rx.id,
        version: rx.version,
        date: rx.effectiveDate.toISOString(),
        expiresAt: rx.expiresAt?.toISOString() ?? null,
        sourceType: rx.sourceType,
        notes: rx.notes,
        od_sph: eyeField(rx.rightEye, 'sph'),
        od_cyl: eyeField(rx.rightEye, 'cyl'),
        od_axis: eyeField(rx.rightEye, 'axis'),
        od_add: eyeField(rx.rightEye, 'add'),
        os_sph: eyeField(rx.leftEye, 'sph'),
        os_cyl: eyeField(rx.leftEye, 'cyl'),
        os_axis: eyeField(rx.leftEye, 'axis'),
        os_add: eyeField(rx.leftEye, 'add'),
        pd: eyeField(rx.rightEye, 'pd'),
        attachment: rx.attachment
          ? {
              id: rx.attachment.id,
              fileName: rx.attachment.fileName,
              mimeType: rx.attachment.mimeType,
              url: `/media/${rx.attachment.storageKey}`,
              uploadedAt: rx.attachment.uploadedAt.toISOString(),
            }
          : null,
      })),
      measurements: customer.measurements.map((measurement) => ({
        id: measurement.id,
        measurementType: measurement.measurementType,
        capturedAt: measurement.capturedAt.toISOString(),
        capturedBy: measurement.capturedBy?.displayName ?? null,
        values: (measurement.values ?? {}) as Record<string, string>,
      })),
      orders: customer.orders.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        total: Number(order.totalAmount),
        paid: order.payments
          .filter((payment) => payment.status === 'CAPTURED' || payment.status === 'PARTIALLY_REFUNDED')
          .reduce((sum, payment) => sum + Number(payment.amount), 0),
        balance: Number(order.balanceAmount),
        refundableAmount: Math.max(
          0,
          order.payments
            .filter((payment) => payment.status === 'CAPTURED' || payment.status === 'PARTIALLY_REFUNDED')
            .reduce((sum, payment) => sum + Number(payment.amount), 0) -
            order.refunds.reduce((sum, refund) => sum + Number(refund.amount), 0),
        ),
        date: order.createdAt.toISOString(),
      })),
      notes: customer.serviceEvents.map((event) => ({
        id: event.id,
        text: event.notes ?? '',
        date: event.createdAt.toISOString(),
      })).filter((event) => event.text.trim().length > 0),
      serviceHistory: customer.serviceEvents.map((event) => ({
        id: event.id,
        eventType: event.eventType,
        outcome: event.outcome,
        notes: event.notes,
        rootCause: event.rootCause,
        date: event.createdAt.toISOString(),
      })),
      appointments: customer.appointments.map((appointment) => ({
        id: appointment.id,
        appointmentType: appointment.appointmentType,
        status: appointment.status,
        startsAt: appointment.startsAt.toISOString(),
        endsAt: appointment.endsAt?.toISOString() ?? null,
        notes: appointment.notes,
      })),
    }
  })

export interface RecentPrescriptionRow {
  id: string
  customerId: string
  patientName: string
  date: string
  version: number
  sourceType: string
  od_sph: string
  os_sph: string
}

export const listRecentPrescriptions = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }): Promise<RecentPrescriptionRow[]> => {
    const scope = await resolveDataScope(context)
    if (!scope) return []

    const prescriptions = await prisma.opticalPrescription.findMany({
      where: { tenantId: scope.tenantId },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: {
        id: true,
        version: true,
        effectiveDate: true,
        sourceType: true,
        rightEye: true,
        leftEye: true,
        customer: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    return prescriptions.map((rx) => ({
      id: rx.id,
      customerId: rx.customer.id,
      patientName: `${rx.customer.firstName} ${rx.customer.lastName}`,
      date: rx.effectiveDate.toISOString(),
      version: rx.version,
      sourceType: rx.sourceType,
      od_sph: eyeField(rx.rightEye, 'sph'),
      os_sph: eyeField(rx.leftEye, 'sph'),
    }))
  })

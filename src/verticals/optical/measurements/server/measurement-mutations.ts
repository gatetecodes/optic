import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { buildAuditPayload } from '#/platform/audit/service'
import { authorizeAction } from '#/platform/auth/authorize'
import { resolveDataScope } from '#/platform/core/data-scope'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'
import { measurementPayloadSchema } from '#/verticals/optical/contracts'

export interface MeasurementRow {
  id: string
  measurementType: string
  capturedAt: string
  capturedBy: string | null
  values: Record<string, string>
  prescriptionId: string | null
  salesOrderId: string | null
}

export const listMeasurements = createServerFn({ method: 'GET' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => z.object({ customerId: z.string().min(1) }).parse(input))
  .handler(async ({ context, data }): Promise<MeasurementRow[]> => {
    const scope = await resolveDataScope(context)
    if (!scope) return []

    const measurements = await prisma.opticalMeasurement.findMany({
      where: {
        tenantId: scope.tenantId,
        customerId: data.customerId,
        ...(scope.branchIds.length ? { branchId: { in: scope.branchIds } } : {}),
      },
      orderBy: { capturedAt: 'desc' },
      select: {
        id: true,
        measurementType: true,
        capturedAt: true,
        values: true,
        prescriptionId: true,
        salesOrderId: true,
        capturedBy: { select: { displayName: true } },
      },
    })

    return measurements.map((measurement) => ({
      id: measurement.id,
      measurementType: measurement.measurementType,
      capturedAt: measurement.capturedAt.toISOString(),
      capturedBy: measurement.capturedBy?.displayName ?? null,
      values: (measurement.values ?? {}) as Record<string, string>,
      prescriptionId: measurement.prescriptionId,
      salesOrderId: measurement.salesOrderId,
    }))
  })

export const recordMeasurement = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => measurementPayloadSchema.parse(input))
  .handler(async ({ context, data }): Promise<MeasurementRow> => {
    const scope = await authorizeAction(context, 'optical.measurement.manage')

    if (!scope.branchId) {
      throw new Error('A branch context is required to record measurements.')
    }

    const customer = await prisma.customer.findFirst({
      where: {
        id: data.customerId,
        tenantId: scope.tenantId,
        deletedAt: null,
      },
      select: { id: true },
    })

    if (!customer) {
      throw new Error('Customer not found.')
    }

    if (data.prescriptionId) {
      const prescription = await prisma.opticalPrescription.findFirst({
        where: {
          id: data.prescriptionId,
          tenantId: scope.tenantId,
          customerId: data.customerId,
        },
        select: { id: true },
      })

      if (!prescription) {
        throw new Error('Prescription not found for this customer.')
      }
    }

    const values = Object.fromEntries(
      Object.entries(data.values).filter(([, value]) => value.trim().length > 0),
    )

    const measurement = await prisma.opticalMeasurement.create({
      data: {
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        customerId: data.customerId,
        capturedById: context.session?.userId ?? null,
        prescriptionId: data.prescriptionId ?? null,
        salesOrderId: data.salesOrderId ?? null,
        measurementType: data.measurementType,
        values,
      },
      select: {
        id: true,
        measurementType: true,
        capturedAt: true,
        values: true,
        prescriptionId: true,
        salesOrderId: true,
        capturedBy: { select: { displayName: true } },
      },
    })

    await prisma.auditEvent.create({
      data: buildAuditPayload({
        eventType: 'MEASUREMENT_CAPTURED',
        entityType: 'optical_measurement',
        entityId: measurement.id,
        actorId: context.session?.userId,
        tenantId: scope.tenantId,
        branchId: scope.branchId,
        correlationId: context.correlationId,
        metadata: {
          customerId: data.customerId,
          measurementType: measurement.measurementType,
          prescriptionId: data.prescriptionId ?? null,
          salesOrderId: data.salesOrderId ?? null,
        },
        afterSnapshot: {
          values,
        },
      }),
    })

    return {
      id: measurement.id,
      measurementType: measurement.measurementType,
      capturedAt: measurement.capturedAt.toISOString(),
      capturedBy: measurement.capturedBy?.displayName ?? null,
      values: (measurement.values ?? {}) as Record<string, string>,
      prescriptionId: measurement.prescriptionId,
      salesOrderId: measurement.salesOrderId,
    }
  })

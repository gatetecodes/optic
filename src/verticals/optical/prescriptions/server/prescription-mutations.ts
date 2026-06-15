import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { uploadDataUrlImage } from '#/infrastructure/storage/upload-image'
import { buildAuditPayload } from '#/platform/audit/service'
import { authorizeAction } from '#/platform/auth/authorize'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'
import {
  prescriptionPayloadSchema,
} from '#/verticals/optical/contracts'
import type { PrescriptionAttachmentRef } from '#/verticals/optical/contracts'

function normalizeEyeValue(value: string | null | undefined) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function normalizeEye(eye: z.infer<typeof prescriptionPayloadSchema>['leftEye']) {
  return {
    sph: normalizeEyeValue(eye.sph),
    cyl: normalizeEyeValue(eye.cyl),
    axis: normalizeEyeValue(eye.axis),
    add: normalizeEyeValue(eye.add),
    pd: normalizeEyeValue(eye.pd),
  } satisfies Record<string, string | null>
}

const attachPrescriptionDocumentInput = z.object({
  prescriptionId: z.string().min(1),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(255),
  imageDataUrl: z.string().min(1),
})

export const createPrescription = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => prescriptionPayloadSchema.parse(input))
  .handler(async ({ context, data }) => {
    const scope = await authorizeAction(context, 'optical.prescription.manage')

    return prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findFirst({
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

      const latest = await tx.opticalPrescription.findFirst({
        where: { tenantId: scope.tenantId, customerId: data.customerId },
        orderBy: { version: 'desc' },
        select: { version: true },
      })

      const prescription = await tx.opticalPrescription.create({
        data: {
          tenantId: scope.tenantId,
          branchId: scope.branchId,
          customerId: data.customerId,
          capturedById: context.session?.userId ?? null,
          sourceReference: data.sourceReference ?? null,
          sourceType: data.sourceType,
          version: (latest?.version ?? 0) + 1,
          effectiveDate: new Date(data.effectiveDate),
          expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
          leftEye: normalizeEye(data.leftEye),
          rightEye: normalizeEye(data.rightEye),
          notes: data.notes ?? null,
        },
        select: {
          id: true,
          version: true,
          effectiveDate: true,
          sourceType: true,
          leftEye: true,
          rightEye: true,
          notes: true,
        },
      })

      await tx.auditEvent.create({
        data: buildAuditPayload({
          eventType: 'PRESCRIPTION_CREATED',
          entityType: 'optical_prescription',
          entityId: prescription.id,
          actorId: context.session?.userId,
          tenantId: scope.tenantId,
          branchId: scope.branchId ?? undefined,
          correlationId: context.correlationId,
          afterSnapshot: {
            version: prescription.version,
            effectiveDate: prescription.effectiveDate.toISOString(),
            sourceType: prescription.sourceType,
          },
          metadata: {
            customerId: data.customerId,
          },
        }),
      })

      return prescription
    })
  })

export const attachPrescriptionDocument = createServerFn({ method: 'POST' })
  .middleware([serverFunctionContextMiddleware])
  .validator((input: unknown) => attachPrescriptionDocumentInput.parse(input))
  .handler(async ({ context, data }): Promise<PrescriptionAttachmentRef> => {
    const scope = await authorizeAction(context, 'optical.prescription.manage')

    const prescription = await prisma.opticalPrescription.findFirst({
      where: {
        id: data.prescriptionId,
        tenantId: scope.tenantId,
      },
      select: {
        id: true,
        customerId: true,
        branchId: true,
      },
    })

    if (!prescription) {
      throw new Error('Prescription not found.')
    }

    const storageKey = await uploadDataUrlImage(
      `prescriptions/${scope.tenantId}/${prescription.customerId}`,
      data.imageDataUrl,
    )

    if (!storageKey) {
      throw new Error('Attachment upload failed.')
    }

    return prisma.$transaction(async (tx) => {
      const document = await tx.document.create({
        data: {
          tenantId: scope.tenantId,
          branchId: prescription.branchId ?? scope.branchId,
          customerId: prescription.customerId,
          kind: 'PRESCRIPTION_SCAN',
          storageKey,
          fileName: data.fileName,
          mimeType: data.mimeType,
        },
        select: {
          id: true,
          fileName: true,
          mimeType: true,
          storageKey: true,
          uploadedAt: true,
        },
      })

      await tx.opticalPrescription.update({
        where: { id: prescription.id },
        data: { attachmentId: document.id },
      })

      await tx.auditEvent.create({
        data: buildAuditPayload({
          eventType: 'PRESCRIPTION_ATTACHMENT_UPLOADED',
          entityType: 'optical_prescription',
          entityId: prescription.id,
          actorId: context.session?.userId,
          tenantId: scope.tenantId,
          branchId: prescription.branchId ?? scope.branchId ?? undefined,
          correlationId: context.correlationId,
          metadata: {
            customerId: prescription.customerId,
            documentId: document.id,
            fileName: document.fileName,
          },
        }),
      })

      return {
        id: document.id,
        fileName: document.fileName,
        mimeType: document.mimeType,
        url: `/media/${document.storageKey}`,
        uploadedAt: document.uploadedAt.toISOString(),
      }
    })
  })

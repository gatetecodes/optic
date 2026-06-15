import { z } from 'zod'

export const measurementTypes = [
  'PD',
  'MONO_PD',
  'SEG_HEIGHT',
  'FITTING_HEIGHT',
  'FRAME_FIT',
] as const

export const measurementTypeSchema = z.enum(measurementTypes)

const nullableString = z.string().trim().optional().nullable()

export const rxEyeSchema = z.object({
  sph: nullableString,
  cyl: nullableString,
  axis: nullableString,
  add: nullableString,
  pd: nullableString,
})

export const prescriptionPayloadSchema = z.object({
  customerId: z.string().min(1),
  effectiveDate: z.string().min(1),
  expiresAt: z.string().optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
  sourceType: z.enum(['PAPER', 'EXTERNAL', 'INTERNAL']).default('INTERNAL'),
  sourceReference: z.string().trim().max(255).optional().nullable(),
  leftEye: rxEyeSchema,
  rightEye: rxEyeSchema,
})

export const prescriptionAttachmentRefSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  url: z.string(),
  uploadedAt: z.string(),
})

export const measurementPayloadSchema = z.object({
  customerId: z.string().min(1),
  prescriptionId: z.string().optional().nullable(),
  salesOrderId: z.string().optional().nullable(),
  measurementType: measurementTypeSchema,
  values: z.record(z.string(), z.string().trim().max(100)).refine(
    (value) => Object.values(value).some((entry) => entry.length > 0),
    'Enter at least one measurement value.',
  ),
})

export const opticalBundleDraftSchema = z.object({
  lineGroupKey: z.string().min(1),
  customerId: z.string().min(1),
  prescriptionId: z.string().optional().nullable(),
  measurementIds: z.array(z.string()).default([]),
  frameProductId: z.string().optional().nullable(),
  lensProductId: z.string().optional().nullable(),
  accessoryProductIds: z.array(z.string()).default([]),
})

export const opticalConfigurationPayloadSchema = z.object({
  lineGroupKey: z.string().min(1),
  frameProductId: z.string().optional().nullable(),
  lensProductId: z.string().optional().nullable(),
  accessoryProductIds: z.array(z.string()).default([]),
  configurationStatus: z.enum(['DRAFT', 'READY', 'BLOCKED']).default('DRAFT'),
  frameDetails: z.record(z.string(), z.unknown()).optional().nullable(),
  lensDetails: z.record(z.string(), z.unknown()).optional().nullable(),
  fittingDetails: z.record(z.string(), z.unknown()).optional().nullable(),
  complianceFlags: z.record(z.string(), z.unknown()).optional().nullable(),
})

export const opticalLineGroupSchema = z.object({
  lineGroupKey: z.string().min(1),
  opticalConfigId: z.string().optional().nullable(),
  prescriptionId: z.string().optional().nullable(),
  productIds: z.array(z.string()).min(1),
})

export const labWorkOrderPayloadSchema = z.object({
  salesOrderId: z.string().min(1),
  dueAt: z.string().optional().nullable(),
  assignedToId: z.string().optional().nullable(),
  externalVendorRef: z.string().trim().max(255).optional().nullable(),
  rootCause: z.string().trim().max(500).optional().nullable(),
  isRemake: z.boolean().default(false),
  parentLabWorkOrderId: z.string().optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
})

export const pickupCompletionPayloadSchema = z.object({
  salesOrderId: z.string().min(1),
  notes: z.string().trim().max(1000).optional().nullable(),
})

export const serviceEventPayloadSchema = z.object({
  customerId: z.string().min(1),
  salesOrderId: z.string().optional().nullable(),
  eventType: z.enum(['ADJUSTMENT', 'REPAIR', 'REMAKE', 'WARRANTY', 'FOLLOW_UP']),
  outcome: z.string().trim().max(255).optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
  rootCause: z.string().trim().max(500).optional().nullable(),
})

export const appointmentPayloadSchema = z.object({
  customerId: z.string().min(1),
  staffId: z.string().optional().nullable(),
  appointmentType: z.enum(['CONSULTATION', 'PICKUP', 'SERVICE', 'WALK_IN']),
  startsAt: z.string().min(1),
  endsAt: z.string().optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
  intakeMetadata: z.record(z.string(), z.unknown()).optional().nullable(),
})

export type MeasurementType = z.infer<typeof measurementTypeSchema>
export type PrescriptionPayload = z.infer<typeof prescriptionPayloadSchema>
export type PrescriptionAttachmentRef = z.infer<typeof prescriptionAttachmentRefSchema>
export type MeasurementPayload = z.infer<typeof measurementPayloadSchema>
export type OpticalBundleDraft = z.infer<typeof opticalBundleDraftSchema>
export type OpticalConfigurationPayload = z.infer<typeof opticalConfigurationPayloadSchema>
export type OpticalLineGroup = z.infer<typeof opticalLineGroupSchema>
export type LabWorkOrderPayload = z.infer<typeof labWorkOrderPayloadSchema>
export type PickupCompletionPayload = z.infer<typeof pickupCompletionPayloadSchema>
export type ServiceEventPayload = z.infer<typeof serviceEventPayloadSchema>
export type AppointmentPayload = z.infer<typeof appointmentPayloadSchema>

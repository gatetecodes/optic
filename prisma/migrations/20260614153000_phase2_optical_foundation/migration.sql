-- Phase 2 optical vertical foundation: prescriptions, measurements, lab lineage,
-- appointments, and grouped optical fulfillment support.

CREATE TYPE "PrescriptionSourceType" AS ENUM ('PAPER', 'EXTERNAL', 'INTERNAL');
CREATE TYPE "OpticalConfigurationStatus" AS ENUM ('DRAFT', 'READY', 'BLOCKED');

ALTER TYPE "AuditEventType" ADD VALUE IF NOT EXISTS 'PRESCRIPTION_CREATED';
ALTER TYPE "AuditEventType" ADD VALUE IF NOT EXISTS 'PRESCRIPTION_ATTACHMENT_UPLOADED';
ALTER TYPE "AuditEventType" ADD VALUE IF NOT EXISTS 'MEASUREMENT_CAPTURED';
ALTER TYPE "AuditEventType" ADD VALUE IF NOT EXISTS 'LAB_READY';
ALTER TYPE "AuditEventType" ADD VALUE IF NOT EXISTS 'LAB_DELIVERED';
ALTER TYPE "AuditEventType" ADD VALUE IF NOT EXISTS 'LAB_REMAKE_CREATED';
ALTER TYPE "AuditEventType" ADD VALUE IF NOT EXISTS 'ORDER_COLLECTED';
ALTER TYPE "AuditEventType" ADD VALUE IF NOT EXISTS 'SERVICE_EVENT_RECORDED';
ALTER TYPE "AuditEventType" ADD VALUE IF NOT EXISTS 'APPOINTMENT_CREATED';
ALTER TYPE "AuditEventType" ADD VALUE IF NOT EXISTS 'APPOINTMENT_CHECKED_IN';
ALTER TYPE "AuditEventType" ADD VALUE IF NOT EXISTS 'APPOINTMENT_COMPLETED';
ALTER TYPE "AuditEventType" ADD VALUE IF NOT EXISTS 'APPOINTMENT_CANCELLED';

ALTER TABLE "OpticalPrescription"
  ADD COLUMN "branchId" TEXT,
  ADD COLUMN "capturedById" TEXT,
  ADD COLUMN "sourceType" "PrescriptionSourceType" NOT NULL DEFAULT 'INTERNAL';

ALTER TABLE "OpticalMeasurement"
  ADD COLUMN "capturedById" TEXT,
  ADD COLUMN "prescriptionId" TEXT,
  ADD COLUMN "salesOrderId" TEXT;

ALTER TABLE "OpticalOrderConfiguration"
  ADD COLUMN "frameProductId" TEXT,
  ADD COLUMN "lensProductId" TEXT,
  ADD COLUMN "accessoryProductIds" JSONB,
  ADD COLUMN "configurationStatus" "OpticalConfigurationStatus" NOT NULL DEFAULT 'DRAFT';

ALTER TABLE "LabWorkOrder"
  ADD COLUMN "assignedToId" TEXT,
  ADD COLUMN "createdById" TEXT,
  ADD COLUMN "rootCause" TEXT,
  ADD COLUMN "isRemake" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "parentLabWorkOrderId" TEXT;

ALTER TABLE "Appointment"
  ADD COLUMN "createdById" TEXT,
  ADD COLUMN "checkInAt" TIMESTAMP(3),
  ADD COLUMN "completedAt" TIMESTAMP(3),
  ADD COLUMN "intakeMetadata" JSONB;

ALTER TABLE "SalesOrderLine"
  ADD COLUMN "lineGroupKey" TEXT;

CREATE INDEX "OpticalMeasurement_tenantId_customerId_capturedAt_idx" ON "OpticalMeasurement"("tenantId", "customerId", "capturedAt");
CREATE INDEX "LabWorkOrder_tenantId_branchId_status_dueAt_idx" ON "LabWorkOrder"("tenantId", "branchId", "status", "dueAt");
CREATE INDEX "ServiceEvent_tenantId_customerId_createdAt_idx" ON "ServiceEvent"("tenantId", "customerId", "createdAt");
CREATE INDEX "Appointment_tenantId_branchId_status_startsAt_idx" ON "Appointment"("tenantId", "branchId", "status", "startsAt");
CREATE INDEX "SalesOrderLine_tenantId_lineGroupKey_idx" ON "SalesOrderLine"("tenantId", "lineGroupKey");

ALTER TABLE "OpticalPrescription"
  ADD CONSTRAINT "OpticalPrescription_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "OpticalPrescription_capturedById_fkey" FOREIGN KEY ("capturedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "OpticalMeasurement"
  ADD CONSTRAINT "OpticalMeasurement_capturedById_fkey" FOREIGN KEY ("capturedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "OpticalMeasurement_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "OpticalPrescription"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "OpticalMeasurement_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES "SalesOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "LabWorkOrder"
  ADD CONSTRAINT "LabWorkOrder_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "LabWorkOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "LabWorkOrder_parentLabWorkOrderId_fkey" FOREIGN KEY ("parentLabWorkOrderId") REFERENCES "LabWorkOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

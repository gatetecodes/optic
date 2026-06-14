-- Add human-readable patient/customer code
ALTER TABLE "Customer" ADD COLUMN "code" TEXT;

-- Unique per tenant (nulls allowed; multiple nulls permitted in Postgres)
CREATE UNIQUE INDEX "Customer_tenantId_code_key" ON "Customer"("tenantId", "code");

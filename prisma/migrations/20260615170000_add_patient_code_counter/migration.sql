CREATE TABLE "PatientCodeCounter" (
  "tenantId" TEXT NOT NULL,
  "lastCode" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PatientCodeCounter_pkey" PRIMARY KEY ("tenantId"),
  CONSTRAINT "PatientCodeCounter_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "PatientCodeCounter" ("tenantId", "lastCode", "createdAt", "updatedAt")
SELECT
  "tenantId",
  COALESCE(
    MAX(
      CASE
        WHEN "code" ~ '^PT-[0-9]+$' THEN CAST(SUBSTRING("code" FROM 4) AS INTEGER)
        ELSE 0
      END
    ),
    0
  ),
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Customer"
GROUP BY "tenantId";

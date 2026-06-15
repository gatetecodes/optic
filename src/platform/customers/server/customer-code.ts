import type { Prisma } from '@prisma/client'

export async function nextPatientCode(
  tx: Prisma.TransactionClient,
  tenantId: string,
): Promise<string> {
  const counter = await tx.patientCodeCounter.upsert({
    where: { tenantId },
    create: { tenantId, lastCode: 1 },
    update: { lastCode: { increment: 1 } },
    select: { lastCode: true },
  })

  return `PT-${String(counter.lastCode).padStart(4, '0')}`
}

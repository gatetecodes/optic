import { prisma } from '#/infrastructure/db/client'

export async function nextPatientCode(tenantId: string): Promise<string> {
  const count = await prisma.customer.count({ where: { tenantId } })

  for (let n = count + 1; n < count + 1000; n += 1) {
    const code = `PT-${String(n).padStart(4, '0')}`
    const exists = await prisma.customer.findFirst({
      where: { tenantId, code },
      select: { id: true },
    })
    if (!exists) return code
  }

  return `PT-${Date.now()}`
}

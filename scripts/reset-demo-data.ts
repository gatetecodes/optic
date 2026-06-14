/*
 * Deletes ONLY the demo domain rows (orders, products, customers, inventory,
 * lab work, prescriptions, appointments) for the first tenant, so they can be
 * regenerated with fresh UUID ids + patient codes. Leaves tenants, branches,
 * users, roles, and auth records untouched. Followed by `pnpm db:seed-demo`.
 */
import 'dotenv/config'

import { createPrismaClient } from '../src/infrastructure/db/client'

const prisma = createPrismaClient()

async function main() {
  const tenant = await prisma.tenant.findFirst({ orderBy: { createdAt: 'asc' }, select: { id: true, name: true } })
  if (!tenant) throw new Error('No tenant found.')
  const tenantId = tenant.id

  // Children first / cascade-aware order.
  await prisma.salesOrder.deleteMany({ where: { tenantId } }) // cascades lines, payments, lab work orders
  await prisma.appointment.deleteMany({ where: { tenantId } })
  await prisma.opticalPrescription.deleteMany({ where: { tenantId } })
  await prisma.inventoryMovement.deleteMany({ where: { tenantId } })
  await prisma.inventoryItem.deleteMany({ where: { tenantId } })
  await prisma.priceListItem.deleteMany({ where: { tenantId } })
  await prisma.priceList.deleteMany({ where: { tenantId } })
  await prisma.customer.deleteMany({ where: { tenantId } }) // cascades remaining measurements/prescriptions
  await prisma.product.deleteMany({ where: { tenantId } })

  console.log(`Cleared demo domain data for "${tenant.name}".`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())

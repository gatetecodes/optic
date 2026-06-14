/*
 * Idempotent demo data for the first seeded tenant (Luma Optical).
 * Additive and safe to re-run: products/inventory/prescriptions are upserted,
 * customers are found-or-created, and orders/lab work/appointments are only
 * created when none exist yet. It never deletes anything.
 *
 *   pnpm db:seed-demo
 */
import 'dotenv/config'

import { createPrismaClient } from '../src/infrastructure/db/client'

const prisma = createPrismaClient()

const PRODUCTS = [
  { sku: 'RB3025-G', name: 'Ray-Ban RB3025 Aviator Gold', category: 'Frames', type: 'STOCK', policy: 'NOT_APPLICABLE', price: 149500, onHand: 18, reorder: 5 },
  { sku: 'OX8046-TI', name: 'Oakley OX8046 Titanium', category: 'Frames', type: 'STOCK', policy: 'NOT_APPLICABLE', price: 179900, onHand: 4, reorder: 5 },
  { sku: 'PR16WS', name: 'Prada PR 16WS', category: 'Frames', type: 'STOCK', policy: 'NOT_APPLICABLE', price: 299900, onHand: 0, reorder: 3 },
  { sku: 'ZEISS-SV-DS', name: 'Zeiss Single Vision DriveSafe', category: 'Lenses', type: 'MADE_TO_ORDER', policy: 'REQUIRED', price: 59900, onHand: 124, reorder: 20 },
  { sku: 'VARILUX-PH360', name: 'Varilux Physio 360', category: 'Lenses', type: 'MADE_TO_ORDER', policy: 'REQUIRED', price: 320000, onHand: 8, reorder: 15 },
  { sku: 'ACUVUE-OASYS24', name: 'Acuvue Oasys 24-Pack', category: 'Contact Lenses', type: 'STOCK', policy: 'OPTIONAL', price: 44900, onHand: 87, reorder: 30 },
  { sku: 'ZEISS-CLEAN', name: 'Zeiss Lens Cleaning Spray 250ml', category: 'Accessories', type: 'STOCK', policy: 'NOT_APPLICABLE', price: 14900, onHand: 45, reorder: 20 },
  { sku: 'OAK-NOSE', name: 'Oakley Replacement Nose Pads', category: 'Accessories', type: 'STOCK', policy: 'NOT_APPLICABLE', price: 12900, onHand: 0, reorder: 10 },
] as const

const CUSTOMERS = [
  { firstName: 'Uwimana', lastName: 'Claudette', email: 'c.uwimana@gmail.com', phone: '+250 788 234 567', tier: 'Gold', district: 'Gasabo' },
  { firstName: 'Habimana', lastName: 'Jean-Pierre', email: 'jp.habimana@yahoo.fr', phone: '+250 722 876 342', tier: 'Platinum', district: 'Nyarugenge' },
  { firstName: 'Mukamana', lastName: 'Aline', email: 'aline.mukamana@email.rw', phone: '+250 733 432 987', tier: 'Silver', district: 'Kicukiro' },
  { firstName: 'Nshimiyimana', lastName: 'Eric', email: 'e.nshimiyimana@email.rw', phone: '+250 788 567 234', tier: 'Gold', district: 'Huye' },
  { firstName: 'Nyiransabimana', lastName: 'Marie', email: 'm.nyiransabimana@gmail.com', phone: '+250 722 789 123', tier: 'Platinum', district: 'Musanze' },
] as const

function atTime(daysFromNow: number, hour: number, minute = 0) {
  const d = new Date()
  d.setDate(d.getDate() + daysFromNow)
  d.setHours(hour, minute, 0, 0)
  return d
}

async function main() {
  const tenant = await prisma.tenant.findFirst({ orderBy: { createdAt: 'asc' }, select: { id: true, name: true } })
  if (!tenant) {
    throw new Error('No tenant found. Run `pnpm db:seed` first.')
  }
  const branch = await prisma.branch.findFirst({ where: { tenantId: tenant.id }, orderBy: { createdAt: 'asc' }, select: { id: true } })
  if (!branch) {
    throw new Error('No branch found for the tenant.')
  }
  const tenantId = tenant.id
  const branchId = branch.id
  const owner = await prisma.user.findFirst({
    where: { memberships: { some: { tenantId } } },
    select: { id: true },
  })

  // A second branch so inter-branch transfers are demoable.
  await prisma.branch.upsert({
    where: { tenantId_code: { tenantId, code: 'KGL-02' } },
    update: {},
    create: {
      tenantId,
      code: 'KGL-02',
      name: 'Nyamirambo Branch',
      city: 'Kigali',
      country: 'Rwanda',
      isActive: true,
    },
  })

  console.log(`Seeding demo data into "${tenant.name}"…`)

  // 1) Products + inventory (upsert — idempotent)
  const productIdBySku = new Map<string, string>()
  for (const p of PRODUCTS) {
    const product = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId, sku: p.sku } },
      update: { name: p.name, category: p.category, type: p.type, prescriptionPolicy: p.policy, metadata: { price: p.price } },
      create: {
        tenantId,
        sku: p.sku,
        name: p.name,
        category: p.category,
        type: p.type,
        prescriptionPolicy: p.policy,
        trackInventory: true,
        isActive: true,
        metadata: { price: p.price },
      },
      select: { id: true },
    })
    productIdBySku.set(p.sku, product.id)

    await prisma.inventoryItem.upsert({
      where: {
        tenantId_branchId_productId_locationCode: {
          tenantId,
          branchId,
          productId: product.id,
          locationCode: 'MAIN',
        },
      },
      update: { onHandQuantity: p.onHand, reorderPoint: p.reorder },
      create: {
        tenantId,
        branchId,
        productId: product.id,
        locationCode: 'MAIN',
        onHandQuantity: p.onHand,
        reorderPoint: p.reorder,
      },
    })

  }
  console.log(`  ✓ ${PRODUCTS.length} products + inventory (unit price in product.metadata)`)

  // 2) Customers (find-or-create by email; human-readable code PT-####)
  const customerIdByEmail = new Map<string, string>()
  for (let i = 0; i < CUSTOMERS.length; i += 1) {
    const c = CUSTOMERS[i]
    const code = `PT-${String(i + 1).padStart(4, '0')}`
    const existing = await prisma.customer.findFirst({ where: { tenantId, email: c.email }, select: { id: true } })
    const id = existing
      ? (await prisma.customer.update({ where: { id: existing.id }, data: { code }, select: { id: true } })).id
      : (
          await prisma.customer.create({
            data: {
              tenantId,
              preferredBranchId: branchId,
              code,
              firstName: c.firstName,
              lastName: c.lastName,
              email: c.email,
              phone: c.phone,
              communicationConsent: true,
              opticalProfile: { tier: c.tier, district: c.district },
            },
            select: { id: true },
          })
        ).id
    customerIdByEmail.set(c.email, id)
  }
  console.log(`  ✓ ${CUSTOMERS.length} customers`)

  // 3) Prescriptions for the first customer (upsert by version)
  const claudette = customerIdByEmail.get('c.uwimana@gmail.com')!
  const rxVersions = [
    { version: 1, effectiveDate: atTime(-400, 9), left: { sph: '-2.00', cyl: '-0.50', axis: '175', add: '+1.00' }, right: { sph: '-2.50', cyl: '-0.25', axis: '170', add: '+1.00' }, pd: '64' },
    { version: 2, effectiveDate: atTime(-30, 9), left: { sph: '-2.50', cyl: '-0.75', axis: '180', add: '+1.50' }, right: { sph: '-3.00', cyl: '-0.50', axis: '175', add: '+1.50' }, pd: '64' },
  ]
  for (const rx of rxVersions) {
    await prisma.opticalPrescription.upsert({
      where: { tenantId_customerId_version: { tenantId, customerId: claudette, version: rx.version } },
      update: {},
      create: {
        tenantId,
        customerId: claudette,
        version: rx.version,
        effectiveDate: rx.effectiveDate,
        leftEye: { ...rx.left, pd: rx.pd },
        rightEye: { ...rx.right, pd: rx.pd },
      },
    })
  }
  console.log('  ✓ prescriptions')

  // 4) Orders + lab work + appointments — only when none exist (idempotent)
  const existingOrders = await prisma.salesOrder.count({ where: { tenantId } })
  if (existingOrders === 0) {
    const orders = [
      { number: 'SO-1085', email: 'c.uwimana@gmail.com', status: 'COLLECTED', sku: 'RB3025-G', lensSku: 'ZEISS-SV-DS', lab: 'DELIVERED', daysDue: -2, paid: true },
      { number: 'SO-1087', email: 'jp.habimana@yahoo.fr', status: 'READY', sku: 'PR16WS', lensSku: 'VARILUX-PH360', lab: 'READY_FOR_PICKUP', daysDue: 0, paid: true },
      { number: 'SO-1089', email: 'aline.mukamana@email.rw', status: 'IN_FULFILLMENT', sku: 'OX8046-TI', lensSku: 'ZEISS-SV-DS', lab: 'IN_LAB', daysDue: 3, paid: false },
      { number: 'SO-1090', email: 'e.nshimiyimana@email.rw', status: 'IN_FULFILLMENT', sku: 'RB3025-G', lensSku: 'VARILUX-PH360', lab: 'QUALITY_CHECK', daysDue: 2, paid: true },
      { number: 'SO-1091', email: 'm.nyiransabimana@gmail.com', status: 'CONFIRMED', sku: 'OX8046-TI', lensSku: 'ZEISS-SV-DS', lab: 'AWAITING_STOCK', daysDue: 5, paid: false },
    ] as const

    const priceBySku: Record<string, number> = Object.fromEntries(PRODUCTS.map((p) => [p.sku, p.price]))

    for (const o of orders) {
      const frameId = productIdBySku.get(o.sku)!
      const lensId = productIdBySku.get(o.lensSku)!
      const customerId = customerIdByEmail.get(o.email)!
      const framePrice = priceBySku[o.sku]
      const lensPrice = priceBySku[o.lensSku]
      const subtotal = framePrice + lensPrice
      const tax = Math.round(subtotal * 0.18)
      const total = subtotal + tax
      const balance = o.paid ? 0 : total

      const order = await prisma.salesOrder.create({
        data: {
          tenantId,
          branchId,
          customerId,
          orderNumber: o.number,
          status: o.status,
          currencyCode: 'RWF',
          subtotalAmount: subtotal,
          taxAmount: tax,
          totalAmount: total,
          balanceAmount: balance,
          confirmedAt: atTime(-3, 10),
          collectedAt: o.status === 'COLLECTED' ? atTime(-1, 14) : null,
          lines: {
            create: [
              { tenantId, productId: frameId, descriptionSnapshot: PRODUCTS.find((p) => p.sku === o.sku)!.name, quantity: 1, unitPrice: framePrice, totalAmount: framePrice },
              { tenantId, productId: lensId, descriptionSnapshot: PRODUCTS.find((p) => p.sku === o.lensSku)!.name, quantity: 1, unitPrice: lensPrice, totalAmount: lensPrice, requiresPrescription: true },
            ],
          },
        },
        select: { id: true },
      })

      if (o.paid) {
        await prisma.payment.create({
          data: { tenantId, branchId, orderId: order.id, method: 'CASH', status: 'CAPTURED', amount: total, currencyCode: 'RWF', capturedAt: atTime(o.status === 'COLLECTED' ? -1 : 0, 11) },
        })
      }

      await prisma.labWorkOrder.create({
        data: {
          tenantId,
          branchId,
          salesOrderId: order.id,
          status: o.lab,
          dueAt: atTime(o.daysDue, 17),
          readyAt: o.lab === 'READY_FOR_PICKUP' || o.lab === 'DELIVERED' ? atTime(-1, 12) : null,
          metadata: { technician: 'Alexis T.', frame: PRODUCTS.find((p) => p.sku === o.sku)!.name, lensType: PRODUCTS.find((p) => p.sku === o.lensSku)!.name },
        },
      })
    }
    console.log(`  ✓ ${orders.length} sales orders + payments + lab work orders`)

    // Appointments today
    const apptPlan = [
      { email: 'c.uwimana@gmail.com', type: 'CONSULTATION', hour: 14, minute: 30 },
      { email: 'jp.habimana@yahoo.fr', type: 'PICKUP', hour: 15, minute: 0 },
      { email: 'aline.mukamana@email.rw', type: 'SERVICE', hour: 16, minute: 0 },
    ] as const
    for (const a of apptPlan) {
      await prisma.appointment.create({
        data: {
          tenantId,
          branchId,
          customerId: customerIdByEmail.get(a.email)!,
          appointmentType: a.type,
          status: 'SCHEDULED',
          startsAt: atTime(0, a.hour, a.minute),
          staffId: owner?.id ?? null,
        },
      })
    }
    console.log(`  ✓ ${apptPlan.length} appointments today`)
  } else {
    console.log(`  • ${existingOrders} orders already present — skipping orders/lab/appointments`)
  }

  console.log('Demo data seeding complete.')
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())

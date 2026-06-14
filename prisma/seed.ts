import 'dotenv/config'

import { z } from 'zod'

import { createPrismaClient } from '../src/infrastructure/db/client'
import {
  bootstrapPlatformAdmin,
  ensureCredentialUser,
} from '../src/platform/auth/bootstrap-platform-admin'
import {
  ensureDefaultTenantRoles,
  ensurePlatformAdminRole,
  syncPermissionCatalog,
} from '../src/platform/auth/rbac'

const prisma = createPrismaClient()

const platformAdminSeedSchema = z
  .object({
    PLATFORM_ADMIN_EMAIL: z.email().optional(),
    PLATFORM_ADMIN_NAME: z.string().trim().min(2).optional(),
    PLATFORM_ADMIN_PASSWORD: z.string().min(8).optional(),
    SEEDED_TENANT_OWNER_EMAIL: z.email().optional(),
    SEEDED_TENANT_OWNER_NAME: z.string().trim().min(2).optional(),
    SEEDED_TENANT_OWNER_PASSWORD: z.string().min(8).optional(),
  })
  .refine(
    (values) => {
      const providedValues = [
        values.PLATFORM_ADMIN_EMAIL,
        values.PLATFORM_ADMIN_NAME,
        values.PLATFORM_ADMIN_PASSWORD,
      ].filter(Boolean)

      return providedValues.length === 0 || providedValues.length === 3
    },
    {
      message:
        'PLATFORM_ADMIN_EMAIL, PLATFORM_ADMIN_NAME, and PLATFORM_ADMIN_PASSWORD must either all be set or all be omitted.',
    },
  )
  .refine(
    (values) => {
      const providedValues = [
        values.SEEDED_TENANT_OWNER_EMAIL,
        values.SEEDED_TENANT_OWNER_NAME,
        values.SEEDED_TENANT_OWNER_PASSWORD,
      ].filter(Boolean)

      return providedValues.length === 0 || providedValues.length === 3
    },
    {
      message:
        'SEEDED_TENANT_OWNER_EMAIL, SEEDED_TENANT_OWNER_NAME, and SEEDED_TENANT_OWNER_PASSWORD must either all be set or all be omitted.',
    },
  )

function readPlatformAdminSeedInput() {
  const values = platformAdminSeedSchema.parse(process.env)

  if (
    !values.PLATFORM_ADMIN_EMAIL ||
    !values.PLATFORM_ADMIN_NAME ||
    !values.PLATFORM_ADMIN_PASSWORD
  ) {
    return null
  }

  return {
    email: values.PLATFORM_ADMIN_EMAIL,
    name: values.PLATFORM_ADMIN_NAME,
    password: values.PLATFORM_ADMIN_PASSWORD,
  }
}

function readSeededTenantOwnerInput() {
  const values = platformAdminSeedSchema.parse(process.env)

  if (
    !values.SEEDED_TENANT_OWNER_EMAIL ||
    !values.SEEDED_TENANT_OWNER_NAME ||
    !values.SEEDED_TENANT_OWNER_PASSWORD
  ) {
    return null
  }

  return {
    email: values.SEEDED_TENANT_OWNER_EMAIL,
    name: values.SEEDED_TENANT_OWNER_NAME,
    password: values.SEEDED_TENANT_OWNER_PASSWORD,
  }
}

async function main() {
  await syncPermissionCatalog(prisma)
  await ensurePlatformAdminRole(prisma)

  const platformAdminInput = readPlatformAdminSeedInput()

  if (platformAdminInput) {
    const adminUser = await bootstrapPlatformAdmin(platformAdminInput)
    console.info(`Platform admin ready: ${adminUser.email}`)
  } else {
    console.info(
      'Skipping platform admin bootstrap. Set PLATFORM_ADMIN_EMAIL, PLATFORM_ADMIN_NAME, and PLATFORM_ADMIN_PASSWORD to enable it during seeding.',
    )
  }

  const tenant = await prisma.tenant.upsert({
    where: { slug: 'luma-optical' },
    update: {
      name: 'Luma Optical',
      status: 'ACTIVE',
      verticals: ['optical'],
      timezone: 'Africa/Kigali',
      defaultCurrency: 'RWF',
    },
    create: {
      slug: 'luma-optical',
      name: 'Luma Optical',
      status: 'ACTIVE',
      verticals: ['optical'],
      timezone: 'Africa/Kigali',
      defaultCurrency: 'RWF',
    },
  })

  const branch = await prisma.branch.upsert({
    where: {
      tenantId_code: {
        tenantId: tenant.id,
        code: 'KGL-01',
      },
    },
    update: {
      name: 'Kigali City Branch',
      city: 'Kigali',
      country: 'Rwanda',
      phone: '+250700000001',
      email: 'kigali@luma-optical.test',
      isActive: true,
    },
    create: {
      tenantId: tenant.id,
      code: 'KGL-01',
      name: 'Kigali City Branch',
      city: 'Kigali',
      country: 'Rwanda',
      phone: '+250700000001',
      email: 'kigali@luma-optical.test',
      inventoryLabel: 'Main floor stockroom',
      receiptFooter: 'Thank you for trusting Luma Optical.',
      isActive: true,
    },
  })

  const roles = await ensureDefaultTenantRoles(tenant.id, prisma)
  console.info(`Seeded tenant roles for ${tenant.slug}`)

  const seededTenantOwnerInput = readSeededTenantOwnerInput()

  if (seededTenantOwnerInput) {
    const owner = await ensureCredentialUser(seededTenantOwnerInput)

    await prisma.user.update({
      where: {
        id: owner.id,
      },
      data: {
        status: 'ACTIVE',
        emailVerified: true,
        preferredTenantId: tenant.id,
        preferredBranchId: branch.id,
      },
    })

    await prisma.staffMembership.upsert({
      where: {
        tenantId_branchId_userId_roleId: {
          tenantId: tenant.id,
          branchId: branch.id,
          userId: owner.id,
          roleId: roles.tenantAdminRole.id,
        },
      },
      update: {
        status: 'ACTIVE',
        isPrimary: true,
        acceptedAt: new Date(),
        suspendedAt: null,
        deactivatedAt: null,
      },
      create: {
        tenantId: tenant.id,
        branchId: branch.id,
        userId: owner.id,
        roleId: roles.tenantAdminRole.id,
        status: 'ACTIVE',
        isPrimary: true,
        acceptedAt: new Date(),
      },
    })

    console.info(`Seeded tenant owner for ${tenant.slug}: ${owner.email}`)
  } else {
    console.info(
      'Skipping seeded tenant owner bootstrap. Set SEEDED_TENANT_OWNER_EMAIL, SEEDED_TENANT_OWNER_NAME, and SEEDED_TENANT_OWNER_PASSWORD to enable it during seeding.',
    )
  }
}

void main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

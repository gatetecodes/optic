import { ScopeType } from '@prisma/client'
import type { Prisma } from '@prisma/client'

import { prisma } from '#/infrastructure/db/client'
import { permissionCatalog } from '#/platform/auth/permissions'

const permissionMeta: Record<
  (typeof permissionCatalog)[number],
  { label: string; description: string }
> = {
  'platform.manage': {
    label: 'Manage platform tenants',
    description: 'Create tenants, manage platform access, and review tenant status.',
  },
  'tenant.manage': {
    label: 'Manage tenant settings',
    description: 'Manage tenant-level configuration, ownership, and lifecycle controls.',
  },
  'branch.manage': {
    label: 'Manage branches',
    description: 'Create and update branches within a tenant.',
  },
  'staff.manage': {
    label: 'Manage staff',
    description: 'Invite staff, assign roles, and change membership status.',
  },
  'customer.manage': {
    label: 'Manage customers',
    description: 'Create, update, and govern customer records.',
  },
  'catalog.manage': {
    label: 'Manage catalog',
    description: 'Maintain products, services, and supporting catalog structures.',
  },
  'inventory.adjust': {
    label: 'Adjust inventory',
    description: 'Create stock adjustments and approve variances.',
  },
  'inventory.transfer': {
    label: 'Transfer inventory',
    description: 'Move inventory between branches and stock locations.',
  },
  'sales.quote': {
    label: 'Create quotes',
    description: 'Create and revise quotes for customers.',
  },
  'sales.checkout': {
    label: 'Process checkout',
    description: 'Confirm sales orders and collect payment.',
  },
  'sales.refund': {
    label: 'Approve refunds',
    description: 'Authorize refunds and reversals.',
  },
  'payments.capture': {
    label: 'Capture payments',
    description: 'Capture and reconcile customer payments.',
  },
  'reporting.view': {
    label: 'View reporting',
    description: 'Access operational and business reporting surfaces.',
  },
  'audit.view': {
    label: 'View audit trail',
    description: 'Review audit records for privileged actions.',
  },
  'optical.prescription.manage': {
    label: 'Manage prescriptions',
    description: 'Create and update customer prescriptions.',
  },
  'optical.measurement.manage': {
    label: 'Manage measurements',
    description: 'Capture and revise optical measurements.',
  },
  'optical.lab.manage': {
    label: 'Manage lab work',
    description: 'Coordinate and update lab fulfillment workflows.',
  },
}

export async function syncPermissionCatalog(tx: Prisma.TransactionClient | typeof prisma = prisma) {
  for (const key of permissionCatalog) {
    await tx.permission.upsert({
      where: { key },
      update: permissionMeta[key],
      create: {
        key,
        ...permissionMeta[key],
      },
    })
  }
}

async function ensureRolePermissionLinks(
  tx: Prisma.TransactionClient | typeof prisma,
  roleId: string,
  permissionKeys: readonly string[],
) {
  const permissions = await tx.permission.findMany({
    where: {
      key: {
        in: [...permissionKeys],
      },
    },
  })

  for (const permission of permissions) {
    await tx.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId,
          permissionId: permission.id,
        },
      },
      update: {},
      create: {
        roleId,
        permissionId: permission.id,
      },
    })
  }
}

export async function ensurePlatformAdminRole(
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) {
  await syncPermissionCatalog(tx)

  let role = await tx.role.findFirst({
    where: {
      scopeType: ScopeType.PLATFORM,
      tenantId: null,
      key: 'platform-admin',
    },
  })

  if (!role) {
    role = await tx.role.create({
      data: {
        scopeType: ScopeType.PLATFORM,
        key: 'platform-admin',
        label: 'Platform Admin',
        description: 'Owns tenant creation, platform governance, and audit oversight.',
      },
    })
  }

  await ensureRolePermissionLinks(tx, role.id, [
    'platform.manage',
    'audit.view',
    'reporting.view',
  ])

  return role
}

export async function ensureTenantAdminRole(
  tenantId: string,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) {
  await syncPermissionCatalog(tx)

  const role = await tx.role.upsert({
    where: {
      tenantId_key: {
        tenantId,
        key: 'tenant-admin',
      },
    },
    update: {
      label: 'Tenant Admin',
      description: 'Owns branch administration, staff invitations, and tenant setup.',
    },
    create: {
      tenantId,
      scopeType: ScopeType.TENANT,
      key: 'tenant-admin',
      label: 'Tenant Admin',
      description: 'Owns branch administration, staff invitations, and tenant setup.',
    },
  })

  await ensureRolePermissionLinks(tx, role.id, [
    'tenant.manage',
    'branch.manage',
    'staff.manage',
    'customer.manage',
    'catalog.manage',
    'inventory.adjust',
    'inventory.transfer',
    'sales.quote',
    'sales.checkout',
    'sales.refund',
    'payments.capture',
    'reporting.view',
    'audit.view',
    'optical.prescription.manage',
    'optical.measurement.manage',
    'optical.lab.manage',
  ])

  return role
}

export async function ensureDefaultTenantRoles(
  tenantId: string,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) {
  const tenantAdminRole = await ensureTenantAdminRole(tenantId, tx)

  const branchManagerRole = await tx.role.upsert({
    where: {
      tenantId_key: {
        tenantId,
        key: 'branch-manager',
      },
    },
    update: {
      label: 'Branch Manager',
      description: 'Runs branch operations and manages local staff workflows.',
    },
    create: {
      tenantId,
      scopeType: ScopeType.BRANCH,
      key: 'branch-manager',
      label: 'Branch Manager',
      description: 'Runs branch operations and manages local staff workflows.',
    },
  })

  await ensureRolePermissionLinks(tx, branchManagerRole.id, [
    'branch.manage',
    'staff.manage',
    'customer.manage',
    'catalog.manage',
    'inventory.adjust',
    'inventory.transfer',
    'sales.quote',
    'sales.checkout',
    'sales.refund',
    'payments.capture',
    'reporting.view',
    'optical.prescription.manage',
    'optical.measurement.manage',
    'optical.lab.manage',
  ])

  const staffMemberRole = await tx.role.upsert({
    where: {
      tenantId_key: {
        tenantId,
        key: 'staff-member',
      },
    },
    update: {
      label: 'Staff Member',
      description: 'Operates within an assigned branch.',
    },
    create: {
      tenantId,
      scopeType: ScopeType.BRANCH,
      key: 'staff-member',
      label: 'Staff Member',
      description: 'Operates within an assigned branch.',
    },
  })

  await ensureRolePermissionLinks(tx, staffMemberRole.id, [
    'customer.manage',
    'sales.quote',
    'sales.checkout',
    'payments.capture',
    'optical.prescription.manage',
    'optical.measurement.manage',
  ])

  return {
    tenantAdminRole,
    branchManagerRole,
    staffMemberRole,
  }
}

import type {
  Branch,
  MembershipStatus,
  Permission,
  PlatformRoleAssignment,
  Role,
  RolePermission,
  StaffMembership,
  User,
} from '@prisma/client'

import { prisma } from '#/infrastructure/db/client'
import type { PermissionKey } from '#/platform/auth/permissions'
import type {
  AuthenticatedActor,
  BranchContext,
  ResolvedAppContext,
  TenantContext,
} from '#/platform/auth/types'

type MembershipWithRole = StaffMembership & {
  role: Role & {
    permissions: Array<RolePermission & { permission: Permission }>
  }
}

type PlatformAssignmentWithRole = PlatformRoleAssignment & {
  role: Role & {
    permissions: Array<RolePermission & { permission: Permission }>
  }
}

export interface RequestedTenantScope {
  tenantSlug?: string
  branchId?: string | null
}

function collectPermissions(
  roles: Array<{
    permissions: Array<RolePermission & { permission: Permission }>
  }>,
) {
  return [...new Set(
    roles.flatMap((role) => role.permissions.map((entry) => entry.permission.key as PermissionKey)),
  )]
}

function buildActor(user: User, platformPermissions: readonly PermissionKey[]): AuthenticatedActor {
  return {
    kind: 'staff',
    userId: user.id,
    email: user.email,
    displayName: user.displayName,
    status: user.status,
    isPlatformAdmin: platformPermissions.includes('platform.manage'),
  }
}

function resolveBranchIds(memberships: MembershipWithRole[]) {
  const scopedBranchIds = memberships
    .map((membership) => membership.branchId)
    .filter((branchId): branchId is string => Boolean(branchId))

  const hasTenantWideMembership = memberships.some((membership) => membership.branchId === null)

  return {
    branchIds: hasTenantWideMembership ? [] : [...new Set(scopedBranchIds)],
    hasFullBranchAccess: hasTenantWideMembership,
  }
}

export function resolveActiveBranchSelection(
  branches: Array<Pick<Branch, 'id' | 'code' | 'name'>>,
  requestedBranchId: string | null | undefined,
  preferredBranchId: string | null | undefined,
) {
  const selectedBranchId = requestedBranchId ?? preferredBranchId ?? branches[0]?.id

  if (!selectedBranchId) {
    return null
  }

  const branch = branches.find((candidate) => candidate.id === selectedBranchId)

  if (!branch) {
    return null
  }

  return {
    branchId: branch.id,
    branchCode: branch.code,
    branchName: branch.name,
  } satisfies BranchContext
}

export async function resolveAppContextForUser(
  userId: string,
  scope: RequestedTenantScope = {},
): Promise<ResolvedAppContext> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      platformAssignments: {
        include: {
          role: {
            include: {
              permissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      },
    },
  })

  if (!user) {
    throw new Error('Authenticated user record was not found.')
  }

  const platformAssignments = user.platformAssignments as PlatformAssignmentWithRole[]
  const platformPermissions = collectPermissions(platformAssignments.map((assignment) => assignment.role))
  const actor = buildActor(user, platformPermissions)

  if (!scope.tenantSlug) {
    return {
      session: {
        sessionId: '',
        sessionToken: '',
        userId: user.id,
        expiresAt: '',
        email: user.email,
        displayName: user.displayName,
        emailVerified: user.emailVerified,
      },
      actor,
      tenant: null,
      branch: null,
      authorization: {
        actorId: user.id,
        isPlatformAdmin: actor.isPlatformAdmin,
        branchIds: [],
        permissions: platformPermissions,
      },
    }
  }

  const tenant = await prisma.tenant.findUnique({
    where: { slug: scope.tenantSlug },
    select: {
      id: true,
      slug: true,
      name: true,
      branches: {
        where: { isActive: true },
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
    },
  })

  if (!tenant) {
    throw new Error('Tenant was not found.')
  }

  const memberships = (await prisma.staffMembership.findMany({
    where: {
      tenantId: tenant.id,
      userId,
      status: 'ACTIVE' satisfies MembershipStatus,
    },
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      },
    },
  })) as MembershipWithRole[]

  if (memberships.length === 0) {
    throw new Error('You do not have access to this tenant.')
  }

  const permissions = collectPermissions(memberships.map((membership) => membership.role))
  const { branchIds, hasFullBranchAccess } = resolveBranchIds(memberships)
  const allowedBranches = hasFullBranchAccess
    ? tenant.branches
    : tenant.branches.filter((branch) => branchIds.includes(branch.id))

  const branch = resolveActiveBranchSelection(allowedBranches, scope.branchId, user.preferredBranchId)

  if (scope.branchId && !branch) {
    throw new Error('You do not have access to the requested branch.')
  }

  const tenantContext: TenantContext = {
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    tenantName: tenant.name,
    accessibleBranchIds: allowedBranches.map((candidate) => candidate.id),
    hasFullBranchAccess,
  }

  return {
    session: {
      sessionId: '',
      sessionToken: '',
      userId: user.id,
      expiresAt: '',
      email: user.email,
      displayName: user.displayName,
      emailVerified: user.emailVerified,
    },
    actor,
    tenant: tenantContext,
    branch,
    authorization: {
      actorId: user.id,
      isPlatformAdmin: actor.isPlatformAdmin,
      tenantId: tenant.id,
      branchIds,
      permissions,
    },
  }
}

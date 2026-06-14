import { prisma } from '#/infrastructure/db/client'
import type { PermissionKey } from '#/platform/auth/permissions'
import type { ServerFunctionContext } from '#/platform/core/request-context'

/**
 * Authorization scope for a write action. Mirrors the read-side DataScope
 * (tenantId/branchId/branchIds) so it is a drop-in replacement, and adds the
 * resolved permission set + actor for server-side RBAC enforcement and audit.
 */
export interface AuthorizedScope {
  tenantId: string
  branchId: string | null
  branchIds: string[]
  actorId: string
  permissions: ReadonlySet<PermissionKey>
  isPlatformAdmin: boolean
}

const permissionSelect = {
  permissions: { select: { permission: { select: { key: true } } } },
} as const

/**
 * Resolves the caller's tenant/branch scope together with the full set of
 * permission keys granted by their active membership role + any platform role
 * assignments. Returns null when the session has no tenant membership and no
 * platform role (i.e. nobody we can authorize).
 */
export async function resolveAuthorizedScope(
  context: ServerFunctionContext,
): Promise<AuthorizedScope | null> {
  if (!context.session) {
    return null
  }

  const userId = context.session.userId

  const [membership, platformAssignments] = await Promise.all([
    prisma.staffMembership.findFirst({
      where: { userId, status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
      select: { tenantId: true, branchId: true, role: { select: permissionSelect } },
    }),
    prisma.platformRoleAssignment.findMany({
      where: { userId },
      select: { role: { select: permissionSelect } },
    }),
  ])

  const permissions = new Set<PermissionKey>()
  for (const assignment of platformAssignments) {
    for (const link of assignment.role.permissions) {
      permissions.add(link.permission.key as PermissionKey)
    }
  }
  const isPlatformAdmin = permissions.has('platform.manage')

  if (!membership) {
    if (permissions.size === 0) return null
    return { tenantId: '', branchId: null, branchIds: [], actorId: userId, permissions, isPlatformAdmin }
  }

  for (const link of membership.role.permissions) {
    permissions.add(link.permission.key as PermissionKey)
  }

  const branchIds = membership.branchId
    ? [membership.branchId]
    : (
        await prisma.branch.findMany({
          where: { tenantId: membership.tenantId, isActive: true },
          select: { id: true },
        })
      ).map((branch) => branch.id)

  return {
    tenantId: membership.tenantId,
    branchId: membership.branchId ?? branchIds.at(0) ?? null,
    branchIds,
    actorId: userId,
    permissions,
    isPlatformAdmin,
  }
}

/**
 * Resolves the authorized scope and enforces that the caller holds the given
 * permission (platform admins bypass). Throws otherwise. Use at the top of
 * every write server function.
 */
export async function authorizeAction(
  context: ServerFunctionContext,
  permission: PermissionKey,
): Promise<AuthorizedScope> {
  const scope = await resolveAuthorizedScope(context)
  if (!scope) {
    throw new Error('You are not authorized to perform this action.')
  }
  if (!scope.isPlatformAdmin && !scope.permissions.has(permission)) {
    throw new Error('You do not have permission to perform this action.')
  }
  return scope
}

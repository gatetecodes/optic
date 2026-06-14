import type { PermissionKey } from '#/platform/auth/permissions'
import type { AuthorizationSnapshot } from '#/platform/auth/types'

export type { AuthorizationSnapshot } from '#/platform/auth/types'

export function hasPermission(
  snapshot: AuthorizationSnapshot,
  permission: PermissionKey,
) {
  return snapshot.permissions.includes(permission)
}

export function hasEveryPermission(
  snapshot: AuthorizationSnapshot,
  permissions: readonly PermissionKey[],
) {
  return permissions.every((permission) => hasPermission(snapshot, permission))
}

export function hasAnyPermission(
  snapshot: AuthorizationSnapshot,
  permissions: readonly PermissionKey[],
) {
  return permissions.some((permission) => hasPermission(snapshot, permission))
}

export function canAccessTenant(
  snapshot: AuthorizationSnapshot,
  tenantId: string,
) {
  return snapshot.tenantId === tenantId
}

export function canAccessBranch(
  snapshot: AuthorizationSnapshot,
  tenantId: string,
  branchId: string,
) {
  if (!canAccessTenant(snapshot, tenantId)) {
    return false
  }

  if (snapshot.branchIds.length === 0) {
    return true
  }

  return snapshot.branchIds.includes(branchId)
}

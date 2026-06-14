import { prisma } from '#/infrastructure/db/client'
import type { ServerFunctionContext } from '#/platform/core/request-context'

export interface DataScope {
  tenantId: string
  /** The user's active branch (their membership branch, or the first tenant branch). */
  branchId: string | null
  /** All branches the user can see (single membership branch, or all tenant branches). */
  branchIds: string[]
}

export interface ActiveMembershipScope {
  tenantId: string
  branchId: string | null
}

export interface ActiveTenantBranch {
  id: string
}

export function buildDataScope(
  membership: ActiveMembershipScope,
  branches: ActiveTenantBranch[],
): DataScope {
  const branchIds = membership.branchId ? [membership.branchId] : branches.map((branch) => branch.id)

  return {
    tenantId: membership.tenantId,
    branchId: membership.branchId ?? branchIds.at(0) ?? null,
    branchIds,
  }
}

/**
 * Resolves the tenant/branch scope for read queries from the authenticated
 * session. Returns null when the session has no tenant membership (e.g. a
 * platform admin) — callers should treat that as "no data" and render an
 * empty state rather than leaking cross-tenant rows.
 */
export async function resolveDataScope(
  context: ServerFunctionContext,
): Promise<DataScope | null> {
  if (!context.session) {
    return null
  }

  const membership = await prisma.staffMembership.findFirst({
    where: { userId: context.session.userId, status: 'ACTIVE' },
    orderBy: { createdAt: 'asc' },
    select: { tenantId: true, branchId: true },
  })

  if (!membership) {
    return null
  }

  const branches = membership.branchId
    ? []
    : await prisma.branch.findMany({
        where: { tenantId: membership.tenantId, isActive: true },
        select: { id: true },
      })

  return buildDataScope(membership, branches)
}

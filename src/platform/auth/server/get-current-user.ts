import { createServerFn } from '@tanstack/react-start'
import type { UserStatus } from '@prisma/client'

import { prisma } from '#/infrastructure/db/client'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

export interface CurrentUser {
  displayName: string
  email: string
  initials: string
  roleLabel: string
  tenantName: string | null
  branchName: string | null
  isPlatformAdmin: boolean
  /** Permission keys granted by the user's membership role. Empty for platform admins (they bypass all checks server-side). */
  permissions: string[]
}

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export interface CurrentUserSource {
  displayName: string
  email: string
  status: UserStatus
  memberships: Array<{
    role: {
      label: string
      permissions: Array<{ permission: { key: string } }>
    }
    tenant: { name: string }
    branch: { name: string } | null
  }>
  platformAssignments: Array<{
    role: { label: string } | null
  }>
}

export function mapCurrentUser(user: CurrentUserSource | null): CurrentUser | null {
  if (!user || user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
    return null
  }

  const isPlatformAdmin = user.platformAssignments.length > 0
  const membership = user.memberships.at(0)

  const roleLabel = isPlatformAdmin
    ? (user.platformAssignments[0]?.role?.label ?? 'Platform Admin')
    : (membership?.role.label ?? 'Staff')

  const permissions = isPlatformAdmin
    ? []
    : (membership?.role.permissions.map((rp) => rp.permission.key) ?? [])

  return {
    displayName: user.displayName,
    email: user.email,
    initials: initialsFrom(user.displayName),
    roleLabel,
    tenantName: membership?.tenant.name ?? null,
    branchName: membership?.branch?.name ?? null,
    isPlatformAdmin,
    permissions,
  }
}

/**
 * Returns the display context for the currently authenticated user, or null
 * when no valid session is present. Used to tailor the app chrome (top bar,
 * dashboard) and as the basis for the route guards.
 */
export const getCurrentUser = createServerFn({
  method: 'GET',
})
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }): Promise<CurrentUser | null> => {
    const session = context.session

    if (!session) {
      return null
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        displayName: true,
        email: true,
        status: true,
        memberships: {
          where: { status: 'ACTIVE' },
          take: 1,
          select: {
            role: {
              select: {
                label: true,
                permissions: {
                  select: { permission: { select: { key: true } } },
                },
              },
            },
            tenant: { select: { name: true } },
            branch: { select: { name: true } },
          },
        },
        platformAssignments: {
          take: 1,
          select: {
            role: { select: { label: true } },
          },
        },
      },
    })

    return mapCurrentUser(user)
  })

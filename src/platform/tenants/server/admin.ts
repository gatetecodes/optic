import { TenantStatus } from '@prisma/client'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { logServerError } from '#/infrastructure/observability/logger'
import { appendAuditEvent } from '#/platform/audit/service'
import { auth } from '#/platform/auth/auth'
import { hasPermission } from '#/platform/auth/authorization'
import { ensureDefaultTenantRoles } from '#/platform/auth/rbac'
import { createOpaqueToken, hashOpaqueToken } from '#/platform/auth/token-service'
import { requireAuthenticatedContext } from '#/platform/core/require-authenticated-context'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'
import { slugify } from '#/platform/tenants/bootstrap'
import { featureFlagCatalog } from '#/shared/contracts/feature-flags'
import { verticalModuleCatalog } from '#/shared/contracts/workflows'

const tenantRoleKeyCatalog = ['tenant-admin', 'branch-manager', 'staff-member'] as const

const createTenantInputSchema = z.object({
  tenantName: z.string().trim().min(2).max(120),
  tenantSlug: z.string().trim().min(2).max(120).optional(),
  timezone: z.string().trim().min(2).default('UTC'),
  currencyCode: z.string().trim().length(3).transform((value) => value.toUpperCase()),
  ownerName: z.string().trim().min(2).max(120),
  ownerEmail: z.string().trim().email(),
  verticals: z.array(z.enum(verticalModuleCatalog)).min(1),
})

const createBranchInputSchema = z.object({
  tenantSlug: z.string().trim().min(2),
  code: z.string().trim().min(2).max(24).transform((value) => value.toUpperCase()),
  name: z.string().trim().min(2).max(120),
  city: z.string().trim().max(120).optional(),
  country: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().email().optional(),
})

const updateBranchInputSchema = createBranchInputSchema.extend({
  branchId: z.string().trim().min(1),
})

const inviteStaffInputSchema = z.object({
  tenantSlug: z.string().trim().min(2),
  email: z.string().trim().email(),
  invitedName: z.string().trim().min(2).max(120).optional(),
  branchId: z.string().trim().min(1).optional(),
  roleId: z.string().trim().min(1),
})

const assignRoleInputSchema = z.object({
  tenantSlug: z.string().trim().min(2),
  membershipId: z.string().trim().min(1),
  roleId: z.string().trim().min(1),
})

const membershipStatusInputSchema = z.object({
  tenantSlug: z.string().trim().min(2),
  membershipId: z.string().trim().min(1),
  nextStatus: z.enum(['SUSPENDED', 'DEACTIVATED']),
})

const activeBranchInputSchema = z.object({
  tenantSlug: z.string().trim().min(2),
  branchId: z.string().trim().min(1),
})

const tenantScopeInputSchema = z.object({
  tenantSlug: z.string().trim().min(2),
  branchId: z.string().trim().optional(),
})

const acceptInviteInputSchema = z.object({
  token: z.string().trim().min(20),
  name: z.string().trim().min(2).max(120),
  password: z.string().min(8),
})

export function validateInvitationToken(invitation: {
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED'
  expiresAt: Date
}) {
  if (invitation.status !== 'PENDING') {
    return {
      valid: false,
      reason: 'This invitation is no longer available.',
    } as const
  }

  if (invitation.expiresAt < new Date()) {
    return {
      valid: false,
      reason: 'This invitation has expired.',
    } as const
  }

  return {
    valid: true,
    reason: null,
  } as const
}

async function requirePlatformAdmin(context: Parameters<typeof requireAuthenticatedContext>[0]) {
  const resolved = await requireAuthenticatedContext(context)

  if (!resolved.authorization.permissions.includes('platform.manage')) {
    throw new Error('Platform admin access is required.')
  }

  return resolved
}

async function requireTenantAdminAccess(
  context: Parameters<typeof requireAuthenticatedContext>[0],
  tenantSlug: string,
  branchId?: string,
) {
  const resolved = await requireAuthenticatedContext(context, { tenantSlug, branchId })

  if (!resolved.tenant || !resolved.authorization.tenantId) {
    throw new Error('Tenant access is required.')
  }

  return resolved
}

function invitationLink(token: string) {
  return `${new URL(getRequest().url).origin}/accept-invite?token=${encodeURIComponent(token)}`
}

async function createInvitationRecord(input: {
  tenantId: string
  branchId?: string
  roleId: string
  email: string
  invitedName?: string
  invitedById: string
}) {
  const token = createOpaqueToken(20)
  const tokenHash = hashOpaqueToken(token)

  const invitation = await prisma.staffInvitation.create({
    data: {
      tenantId: input.tenantId,
      branchId: input.branchId,
      roleId: input.roleId,
      email: input.email.toLowerCase(),
      invitedName: input.invitedName,
      tokenHash,
      invitedById: input.invitedById,
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7),
    },
  })

  return {
    invitation,
    rawToken: token,
  }
}

async function loadTenantOverview(tenantSlug: string, branchId?: string) {
  const tenant = await prisma.tenant.findUniqueOrThrow({
    where: { slug: tenantSlug },
    include: {
      branches: {
        orderBy: { name: 'asc' },
      },
      roles: {
        where: {
          key: {
            in: [...tenantRoleKeyCatalog],
          },
        },
        orderBy: { label: 'asc' },
      },
      memberships: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              status: true,
            },
          },
          role: {
            select: {
              id: true,
              key: true,
              label: true,
            },
          },
          branch: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      },
      invitations: {
        include: {
          role: {
            select: {
              id: true,
              key: true,
              label: true,
            },
          },
          branch: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  })

  return {
    tenant,
    activeBranchId: branchId ?? null,
  }
}

export const loadPlatformAdminOverview = createServerFn({
  method: 'GET',
})
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }) => {
    const resolved = await requirePlatformAdmin(context)

    const tenants = await prisma.tenant.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            branches: true,
            memberships: true,
            invitations: true,
          },
        },
      },
    })

    return {
      viewer: resolved.actor,
      tenants,
    }
  })

export const loadPlatformTenantOverview = createServerFn({
  method: 'GET',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => z.object({ tenantSlug: z.string().trim().min(2) }).parse(input))
  .handler(async ({ context, data }) => {
    const resolved = await requirePlatformAdmin(context)
    const overview = await loadTenantOverview(data.tenantSlug)

    return {
      viewer: resolved.actor,
      ...overview,
    }
  })

export const loadTenantAdminOverview = createServerFn({
  method: 'GET',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => tenantScopeInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const resolved = await requireTenantAdminAccess(context, data.tenantSlug, data.branchId)

    return {
      viewer: resolved.actor,
      authorization: resolved.authorization,
      branch: resolved.branch,
      ...await loadTenantOverview(data.tenantSlug, data.branchId),
    }
  })

export const createTenant = createServerFn({
  method: 'POST',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => createTenantInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const resolved = await requirePlatformAdmin(context)

    const tenantSlug = data.tenantSlug ? slugify(data.tenantSlug) : slugify(data.tenantName)

    try {
      const result = await prisma.$transaction(async (tx) => {
        const tenant = await tx.tenant.create({
          data: {
            slug: tenantSlug,
            name: data.tenantName,
            status: TenantStatus.ACTIVE,
            defaultCurrency: data.currencyCode,
            timezone: data.timezone,
            verticals: [...new Set(data.verticals)],
          },
        })

        const roles = await ensureDefaultTenantRoles(tenant.id, tx)

        for (const key of featureFlagCatalog) {
          await tx.featureFlag.upsert({
            where: {
              tenantId_key_scope: {
                tenantId: tenant.id,
                key,
                scope: 'TENANT',
              },
            },
            update: {},
            create: {
              tenantId: tenant.id,
              key,
              scope: 'TENANT',
              enabled: key === 'audit-log',
            },
          })
        }

        for (const vertical of [...new Set(data.verticals)]) {
          await tx.verticalModule.upsert({
            where: {
              tenantId_key: {
                tenantId: tenant.id,
                key: vertical,
              },
            },
            update: {
              enabled: true,
            },
            create: {
              tenantId: tenant.id,
              key: vertical,
              label: vertical,
              enabled: true,
            },
          })
        }

        return {
          tenant,
          ownerRoleId: roles.tenantAdminRole.id,
        }
      })

      const { invitation, rawToken } = await createInvitationRecord({
        tenantId: result.tenant.id,
        roleId: result.ownerRoleId,
        email: data.ownerEmail,
        invitedName: data.ownerName,
        invitedById: resolved.actor.userId,
      })

      await appendAuditEvent({
        eventType: 'TENANT_CREATED',
        entityType: 'tenant',
        entityId: result.tenant.id,
        actorId: resolved.actor.userId,
        tenantId: result.tenant.id,
        correlationId: context.correlationId,
        afterSnapshot: {
          slug: result.tenant.slug,
          name: result.tenant.name,
          ownerInviteId: invitation.id,
        },
      })

      return {
        tenant: result.tenant,
        ownerInvitationId: invitation.id,
        ownerInvitationLink: invitationLink(rawToken),
      }
    } catch (error) {
      logServerError('tenant.create.failed', error, {
        correlationId: context.correlationId,
        actorId: resolved.actor.userId,
        route: 'createTenant',
        outcome: 'failure',
      })
      throw error
    }
  })

export const createBranch = createServerFn({
  method: 'POST',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => createBranchInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const resolved = await requireTenantAdminAccess(context, data.tenantSlug)

    if (!hasPermission(resolved.authorization, 'branch.manage')) {
      throw new Error('You do not have permission to create branches.')
    }

    const branch = await prisma.branch.create({
      data: {
        tenantId: resolved.tenant!.tenantId,
        code: data.code,
        name: data.name,
        city: data.city,
        country: data.country,
        phone: data.phone,
        email: data.email,
      },
    })

    await appendAuditEvent({
      eventType: 'BRANCH_CREATED',
      entityType: 'branch',
      entityId: branch.id,
      actorId: resolved.actor.userId,
      tenantId: resolved.tenant!.tenantId,
      branchId: branch.id,
      correlationId: context.correlationId,
      afterSnapshot: {
        code: branch.code,
        name: branch.name,
      },
    })

    return branch
  })

export const updateBranch = createServerFn({
  method: 'POST',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => updateBranchInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const resolved = await requireTenantAdminAccess(context, data.tenantSlug)

    if (!hasPermission(resolved.authorization, 'branch.manage')) {
      throw new Error('You do not have permission to update branches.')
    }

    const existingBranch = await prisma.branch.findUniqueOrThrow({
      where: { id: data.branchId },
    })

    if (existingBranch.tenantId !== resolved.tenant!.tenantId) {
      throw new Error('You do not have access to this branch.')
    }

    const updatedBranch = await prisma.branch.update({
      where: { id: data.branchId },
      data: {
        code: data.code,
        name: data.name,
        city: data.city,
        country: data.country,
        phone: data.phone,
        email: data.email,
      },
    })

    await appendAuditEvent({
      eventType: 'BRANCH_UPDATED',
      entityType: 'branch',
      entityId: updatedBranch.id,
      actorId: resolved.actor.userId,
      tenantId: resolved.tenant!.tenantId,
      branchId: updatedBranch.id,
      correlationId: context.correlationId,
      beforeSnapshot: {
        code: existingBranch.code,
        name: existingBranch.name,
      },
      afterSnapshot: {
        code: updatedBranch.code,
        name: updatedBranch.name,
      },
    })

    return updatedBranch
  })

export const inviteStaffMember = createServerFn({
  method: 'POST',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => inviteStaffInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const resolved = await requireTenantAdminAccess(context, data.tenantSlug, data.branchId)

    if (!hasPermission(resolved.authorization, 'staff.manage')) {
      throw new Error('You do not have permission to invite staff.')
    }

    const role = await prisma.role.findUniqueOrThrow({
      where: { id: data.roleId },
      select: { id: true, tenantId: true, key: true, label: true },
    })

    if (role.tenantId !== resolved.tenant!.tenantId) {
      throw new Error('That role does not belong to this tenant.')
    }

    if (data.branchId) {
      const branch = await prisma.branch.findUniqueOrThrow({
        where: { id: data.branchId },
        select: { tenantId: true },
      })

      if (branch.tenantId !== resolved.tenant!.tenantId) {
        throw new Error('That branch does not belong to this tenant.')
      }
    }

    const { invitation, rawToken } = await createInvitationRecord({
      tenantId: resolved.tenant!.tenantId,
      branchId: data.branchId,
      roleId: role.id,
      email: data.email,
      invitedName: data.invitedName,
      invitedById: resolved.actor.userId,
    })

    const inviteUrl = invitationLink(rawToken)

    await appendAuditEvent({
      eventType: 'STAFF_INVITED',
      entityType: 'staff_invitation',
      entityId: invitation.id,
      actorId: resolved.actor.userId,
      tenantId: resolved.tenant!.tenantId,
      branchId: data.branchId,
      correlationId: context.correlationId,
      metadata: {
        email: data.email,
        roleId: role.id,
        inviteUrl,
      },
    })

    return {
      invitationId: invitation.id,
      inviteUrl,
    }
  })

export const assignMembershipRole = createServerFn({
  method: 'POST',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => assignRoleInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const resolved = await requireTenantAdminAccess(context, data.tenantSlug)

    if (!hasPermission(resolved.authorization, 'staff.manage')) {
      throw new Error('You do not have permission to assign roles.')
    }

    const [membership, role] = await Promise.all([
      prisma.staffMembership.findUniqueOrThrow({
        where: { id: data.membershipId },
        include: {
          role: {
            select: {
              id: true,
              key: true,
              label: true,
            },
          },
        },
      }),
      prisma.role.findUniqueOrThrow({
        where: { id: data.roleId },
        select: {
          id: true,
          tenantId: true,
          key: true,
          label: true,
        },
      }),
    ])

    if (membership.tenantId !== resolved.tenant!.tenantId || role.tenantId !== resolved.tenant!.tenantId) {
      throw new Error('Cross-tenant role assignment is not allowed.')
    }

    const updatedMembership = await prisma.staffMembership.update({
      where: { id: membership.id },
      data: {
        roleId: role.id,
      },
      include: {
        role: true,
      },
    })

    await appendAuditEvent({
      eventType: 'MEMBERSHIP_ROLE_ASSIGNED',
      entityType: 'staff_membership',
      entityId: membership.id,
      actorId: resolved.actor.userId,
      tenantId: resolved.tenant!.tenantId,
      branchId: membership.branchId ?? undefined,
      correlationId: context.correlationId,
      beforeSnapshot: {
        roleId: membership.role.id,
        roleKey: membership.role.key,
      },
      afterSnapshot: {
        roleId: updatedMembership.role.id,
        roleKey: updatedMembership.role.key,
      },
    })

    return updatedMembership
  })

export const suspendMembership = createServerFn({
  method: 'POST',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => membershipStatusInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const resolved = await requireTenantAdminAccess(context, data.tenantSlug)

    if (!hasPermission(resolved.authorization, 'staff.manage')) {
      throw new Error('You do not have permission to change membership status.')
    }

    const membership = await prisma.staffMembership.findUniqueOrThrow({
      where: { id: data.membershipId },
    })

    if (membership.tenantId !== resolved.tenant!.tenantId) {
      throw new Error('Cross-tenant membership updates are not allowed.')
    }

    const updatedMembership = await prisma.staffMembership.update({
      where: { id: membership.id },
      data: {
        status: data.nextStatus,
        suspendedAt: data.nextStatus === 'SUSPENDED' ? new Date() : membership.suspendedAt,
        deactivatedAt: data.nextStatus === 'DEACTIVATED' ? new Date() : membership.deactivatedAt,
      },
    })

    await appendAuditEvent({
      eventType: data.nextStatus === 'SUSPENDED' ? 'STAFF_SUSPENDED' : 'STAFF_DEACTIVATED',
      entityType: 'staff_membership',
      entityId: membership.id,
      actorId: resolved.actor.userId,
      tenantId: resolved.tenant!.tenantId,
      branchId: membership.branchId ?? undefined,
      correlationId: context.correlationId,
      beforeSnapshot: {
        status: membership.status,
      },
      afterSnapshot: {
        status: updatedMembership.status,
      },
    })

    return updatedMembership
  })

export const setActiveBranch = createServerFn({
  method: 'POST',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => activeBranchInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const resolved = await requireTenantAdminAccess(context, data.tenantSlug, data.branchId)

    await prisma.user.update({
      where: { id: resolved.actor.userId },
      data: {
        preferredTenantId: resolved.tenant!.tenantId,
        preferredBranchId: data.branchId,
      },
    })

    return {
      ok: true,
    }
  })

export const acceptStaffInvitation = createServerFn({
  method: 'POST',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => acceptInviteInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const tokenHash = hashOpaqueToken(data.token)
    const invitation = await prisma.staffInvitation.findUnique({
      where: { tokenHash },
      include: {
        tenant: {
          select: {
            id: true,
            slug: true,
          },
        },
        branch: {
          select: {
            id: true,
          },
        },
      },
    })

    if (!invitation) {
      throw new Error('This invitation could not be found.')
    }

    const validation = validateInvitationToken(invitation)

    if (!validation.valid) {
      throw new Error(validation.reason)
    }

    const existingUser = await prisma.user.findUnique({
      where: {
        email: invitation.email,
      },
      select: {
        id: true,
      },
    })

    if (existingUser) {
      throw new Error('This email address already belongs to an existing account.')
    }

    try {
      await auth.api.signUpEmail({
        headers: getRequest().headers,
        body: {
          email: invitation.email,
          name: data.name,
          password: data.password,
        },
      })

      const user = await prisma.user.update({
        where: { email: invitation.email },
        data: {
          status: 'ACTIVE',
          emailVerified: true,
          preferredTenantId: invitation.tenantId,
          preferredBranchId: invitation.branchId,
        },
      })

      await prisma.$transaction(async (tx) => {
        await tx.staffMembership.create({
          data: {
            tenantId: invitation.tenantId,
            branchId: invitation.branchId,
            userId: user.id,
            roleId: invitation.roleId,
            status: 'ACTIVE',
            invitedAt: invitation.createdAt,
            acceptedAt: new Date(),
            isPrimary: true,
          },
        })

        await tx.staffInvitation.update({
          where: { id: invitation.id },
          data: {
            status: 'ACCEPTED',
            acceptedByUserId: user.id,
            acceptedAt: new Date(),
          },
        })
      })

      await appendAuditEvent({
        eventType: 'STAFF_INVITE_ACCEPTED',
        entityType: 'staff_invitation',
        entityId: invitation.id,
        actorId: user.id,
        tenantId: invitation.tenantId,
        branchId: invitation.branchId ?? undefined,
        correlationId: context.correlationId,
      })

      return {
        redirectTo: `/tenant/${invitation.tenant.slug}${invitation.branch?.id ? `?branch=${encodeURIComponent(invitation.branch.id)}` : ''}`,
      }
    } catch (error) {
      logServerError('staff.invite.accept.failed', error, {
        correlationId: context.correlationId,
        route: 'acceptStaffInvitation',
        outcome: 'failure',
      })
      throw error
    }
  })

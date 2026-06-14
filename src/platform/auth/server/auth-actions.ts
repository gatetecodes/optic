import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'

import { prisma } from '#/infrastructure/db/client'
import { logServerError, logger } from '#/infrastructure/observability/logger'
import { appendAuditEvent } from '#/platform/audit/service'
import { auth } from '#/platform/auth/auth'
import { createOpaqueToken } from '#/platform/auth/token-service'
import { serverFunctionContextMiddleware } from '#/platform/core/request-context'

const signInInputSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8),
})

const forgotPasswordInputSchema = z.object({
  email: z.string().trim().email(),
})

const resetPasswordInputSchema = z.object({
  token: z.string().trim().min(16),
  newPassword: z.string().min(8),
})

export interface PostSignInUserState {
  preferredTenantId: string | null
  preferredBranchId: string | null
  memberships: Array<{
    tenant: { slug: string }
    branchId: string | null
  }>
  platformAssignments: Array<{ id: string }>
}

export function buildPostSignInRedirect(user: PostSignInUserState) {
  if (user.platformAssignments.length > 0) {
    return '/platform'
  }

  if (user.memberships.length === 0) {
    return '/'
  }

  return '/dashboard'
}

export const signInWithPassword = createServerFn({
  method: 'POST',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => signInInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const request = getRequest()

    try {
      const user = await prisma.user.findUnique({
        where: { email: data.email.toLowerCase() },
        include: {
          memberships: {
            where: {
              status: 'ACTIVE',
            },
            include: {
              tenant: {
                select: { slug: true },
              },
            },
          },
          platformAssignments: {
            select: { id: true },
          },
        },
      })

      if (!user) {
        throw new Error('Invalid email or password.')
      }

      if (user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
        throw new Error('Your account is not allowed to sign in.')
      }

      await auth.api.signInEmail({
        headers: request.headers,
        body: {
          email: data.email,
          password: data.password,
          rememberMe: true,
        },
      })

      await prisma.user.update({
        where: { id: user.id },
        data: {
          lastLoginAt: new Date(),
        },
      })

      await appendAuditEvent({
        eventType: 'LOGIN',
        entityType: 'user',
        entityId: user.id,
        actorId: user.id,
        correlationId: context.correlationId,
        metadata: {
          email: user.email,
        },
      })

      return {
        redirectTo: buildPostSignInRedirect(user),
      }
    } catch (error) {
      logServerError('auth.sign_in.failed', error, {
        correlationId: context.correlationId,
        route: 'signInWithPassword',
        outcome: 'failure',
      })
      throw error
    }
  })

export const requestPasswordReset = createServerFn({
  method: 'POST',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => forgotPasswordInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const user = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
      select: { id: true, email: true },
    })

    if (!user) {
      return {
        ok: true,
        resetUrl: null,
      }
    }

    const token = createOpaqueToken(16)

    await prisma.verification.create({
      data: {
        identifier: `reset-password:${token}`,
        value: user.id,
        expiresAt: new Date(Date.now() + 1000 * 60 * 30),
      },
    })

    const resetUrl = `${requestUrlOrigin()}/reset-password?token=${encodeURIComponent(token)}`

    await appendAuditEvent({
      eventType: 'PASSWORD_RESET_REQUESTED',
      entityType: 'user',
      entityId: user.id,
      actorId: user.id,
      correlationId: context.correlationId,
      metadata: {
        email: user.email,
        resetUrl,
      },
    })

    logger.info('auth.password_reset.requested', {
      correlationId: context.correlationId,
      actorId: user.id,
      outcome: 'success',
      route: 'requestPasswordReset',
    })

    return {
      ok: true,
      resetUrl,
    }
  })

export const completePasswordReset = createServerFn({
  method: 'POST',
})
  .middleware([serverFunctionContextMiddleware])
  .validator((input) => resetPasswordInputSchema.parse(input))
  .handler(async ({ context, data }) => {
    const verification = await prisma.verification.findFirst({
      where: {
        identifier: `reset-password:${data.token}`,
      },
      select: {
        value: true,
        expiresAt: true,
      },
    })

    if (!verification || verification.expiresAt < new Date()) {
      throw new Error('This reset link is invalid or has expired.')
    }

    try {
      await auth.api.resetPassword({
        headers: getRequest().headers,
        body: {
          token: data.token,
          newPassword: data.newPassword,
        },
      })

      await appendAuditEvent({
        eventType: 'PASSWORD_RESET_COMPLETED',
        entityType: 'user',
        entityId: verification.value,
        actorId: verification.value,
        correlationId: context.correlationId,
      })

      return {
        ok: true,
      }
    } catch (error) {
      logServerError('auth.password_reset.failed', error, {
        correlationId: context.correlationId,
        actorId: verification.value,
        route: 'completePasswordReset',
        outcome: 'failure',
      })
      throw error
    }
  })

export const signOutUser = createServerFn({
  method: 'POST',
})
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }) => {
    if (context.session) {
      await appendAuditEvent({
        eventType: 'SIGN_OUT',
        entityType: 'session',
        entityId: context.session.sessionId,
        actorId: context.session.userId,
        correlationId: context.correlationId,
      })
    }

    await auth.api.signOut({
      headers: getRequest().headers,
    })

    return {
      ok: true,
    }
  })

function requestUrlOrigin() {
  return new URL(getRequest().url).origin
}

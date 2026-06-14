import type { RequestedTenantScope } from '#/platform/auth/permission-service'
import { resolveAppContextForUser } from '#/platform/auth/permission-service'
import type {
  AppSession,
  AuthenticatedActor,
  AuthorizationSnapshot,
} from '#/platform/auth/types'
import type { ServerFunctionContext } from '#/platform/core/request-context'

/*
 * Server-only helper. This is intentionally kept out of request-context.ts:
 * that module defines `serverFunctionContextMiddleware`, whose reference is
 * embedded in every server function's `.middleware([...])` chain and therefore
 * survives into the client bundle. A plain (non-split) export living alongside
 * the middleware would drag its imports — here, Prisma via resolveAppContextForUser
 * — into the browser, throwing `Buffer is not defined` and aborting hydration.
 */
export async function requireAuthenticatedContext(
  context: ServerFunctionContext,
  scope: RequestedTenantScope = {},
) {
  if (!context.session || !context.actor) {
    throw new Error('Authentication is required for this action.')
  }

  const resolved = await resolveAppContextForUser(context.session.userId, scope)

  return {
    ...context,
    session: {
      ...context.session,
      ...resolved.session,
      sessionId: context.session.sessionId,
      sessionToken: context.session.sessionToken,
      expiresAt: context.session.expiresAt,
    },
    actor: {
      ...resolved.actor,
      isPlatformAdmin: resolved.authorization.isPlatformAdmin,
    },
    tenant: resolved.tenant,
    branch: resolved.branch,
    authorization: resolved.authorization,
  } satisfies ServerFunctionContext & {
    session: AppSession
    actor: AuthenticatedActor
    authorization: AuthorizationSnapshot
  }
}

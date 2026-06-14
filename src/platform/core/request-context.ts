import { createMiddleware } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'

import { getAppSession, getUserStatus } from '#/platform/auth/session'
import type {
  AppSession,
  AuthenticatedActor,
  AuthorizationSnapshot,
  BranchContext,
  TenantContext,
} from '#/platform/auth/types'
import { createCorrelationId } from '#/platform/core/correlation-id'

export interface ServerFunctionContext {
  session: AppSession | null
  actor: AuthenticatedActor | null
  tenant: TenantContext | null
  branch: BranchContext | null
  authorization: AuthorizationSnapshot | null
  correlationId: string
  requestStartedAt: string
}

export const serverFunctionContextMiddleware = createMiddleware({
  type: 'function',
}).server(async ({ next }) => {
  const request = getRequest()
  const session = await getAppSession(request.headers)

  let actor: AuthenticatedActor | null = null

  if (session) {
    const status = await getUserStatus(session.userId)

    actor = {
      kind: 'staff',
      userId: session.userId,
      email: session.email,
      displayName: session.displayName,
      status: status ?? 'ACTIVE',
      isPlatformAdmin: false,
    }
  }

  return next({
    context: {
      session,
      actor,
      tenant: null,
      branch: null,
      authorization: null,
      correlationId: createCorrelationId(),
      requestStartedAt: new Date().toISOString(),
    } satisfies ServerFunctionContext,
  })
})

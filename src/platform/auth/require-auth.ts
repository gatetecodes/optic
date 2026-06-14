import { redirect } from '@tanstack/react-router'

import { getCurrentUser } from '#/platform/auth/server/get-current-user'
import type { CurrentUser } from '#/platform/auth/server/get-current-user'

/**
 * Route guard for protected (after-login) routes. Resolves the current user
 * from the session cookie and redirects to /login when unauthenticated.
 * Call from a route `beforeLoad`; the returned user is merged into route context.
 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser()

  if (!user) {
    throw redirect({ to: '/login' })
  }

  return user
}

import type { UserStatus } from '@prisma/client'

import { prisma } from '#/infrastructure/db/client'
import { auth } from '#/platform/auth/auth'
import type { AppSession } from '#/platform/auth/types'

export async function getAppSession(headers: Headers): Promise<AppSession | null> {
  const currentSession = await auth.api.getSession({
    headers,
  })

  if (!currentSession) {
    return null
  }

  return {
    sessionId: currentSession.session.id,
    sessionToken: currentSession.session.token,
    userId: currentSession.user.id,
    expiresAt: currentSession.session.expiresAt.toISOString(),
    email: currentSession.user.email,
    displayName: currentSession.user.name,
    emailVerified: currentSession.user.emailVerified,
  }
}

export async function getUserStatus(userId: string): Promise<UserStatus | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { status: true },
  })

  return user?.status ?? null
}

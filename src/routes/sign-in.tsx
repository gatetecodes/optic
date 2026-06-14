import { createFileRoute, redirect } from '@tanstack/react-router'

import { getCurrentUser } from '#/platform/auth/server/get-current-user'

export const Route = createFileRoute('/sign-in')({
  beforeLoad: async () => {
    const user = await getCurrentUser()
    if (user) {
      throw redirect({ to: user.isPlatformAdmin ? '/platform' : '/dashboard' })
    }

    throw redirect({ to: '/login' })
  },
})

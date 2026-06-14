import { createFileRoute, redirect } from '@tanstack/react-router'

import { getCurrentUser } from '#/platform/auth/server/get-current-user'

export const Route = createFileRoute('/platform/tenants')({
  loader: async () => {
    const user = await getCurrentUser()
    if (!user) {
      throw redirect({ to: '/login' })
    }

    throw redirect({ to: '/platform' })
  },
})

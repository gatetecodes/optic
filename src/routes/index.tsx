import { createFileRoute, redirect } from '@tanstack/react-router'

import { getCurrentUser } from '#/platform/auth/server/get-current-user'

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const user = await getCurrentUser()
    throw redirect({ to: user ? (user.isPlatformAdmin ? '/platform' : '/dashboard') : '/login' })
  },
})

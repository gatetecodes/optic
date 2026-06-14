import { createFileRoute, redirect } from '@tanstack/react-router'

import Login from '#/pages/Login'
import { getCurrentUser } from '#/platform/auth/server/get-current-user'

export const Route = createFileRoute('/login')({
  beforeLoad: async () => {
    const user = await getCurrentUser()
    if (user) {
      throw redirect({ to: user.isPlatformAdmin ? '/platform' : '/dashboard' })
    }

  },
  component: Login,
})

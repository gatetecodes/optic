import { createFileRoute, redirect } from '@tanstack/react-router'

import Dashboard from '#/pages/Dashboard'
import { requireUser } from '#/platform/auth/require-auth'

export const Route = createFileRoute('/dashboard')({
  beforeLoad: async () => {
    const user = await requireUser()
    if (user.isPlatformAdmin) throw redirect({ to: '/platform' })
  },
  component: Dashboard,
})

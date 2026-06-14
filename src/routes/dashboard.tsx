import { createFileRoute } from '@tanstack/react-router'

import Dashboard from '#/pages/Dashboard'
import { requireUser } from '#/platform/auth/require-auth'

export const Route = createFileRoute('/dashboard')({
  beforeLoad: () => requireUser(),
  component: Dashboard,
})

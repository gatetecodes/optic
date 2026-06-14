import { createFileRoute } from '@tanstack/react-router'

import Customers from '#/pages/Customers'
import { requireUser } from '#/platform/auth/require-auth'

export const Route = createFileRoute('/customers')({
  beforeLoad: () => requireUser(),
  component: Customers,
})

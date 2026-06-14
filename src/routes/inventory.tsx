import { createFileRoute } from '@tanstack/react-router'

import Inventory from '#/pages/Inventory'
import { requireUser } from '#/platform/auth/require-auth'

export const Route = createFileRoute('/inventory')({
  beforeLoad: () => requireUser(),
  component: Inventory,
})

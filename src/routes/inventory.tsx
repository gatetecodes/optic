import { createFileRoute } from '@tanstack/react-router'

import { inventoryQuerySchema } from '#/features/inventory/query-schema'
import Inventory from '#/pages/Inventory'
import { requireUser } from '#/platform/auth/require-auth'

export const Route = createFileRoute('/inventory')({
  validateSearch: inventoryQuerySchema,
  beforeLoad: () => requireUser(),
  component: Inventory,
})

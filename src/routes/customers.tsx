import { createFileRoute } from '@tanstack/react-router'

import { customersQuerySchema } from '#/features/customers/query-schema'
import Customers from '#/pages/Customers'
import { requireUser } from '#/platform/auth/require-auth'

export const Route = createFileRoute('/customers')({
  validateSearch: customersQuerySchema,
  beforeLoad: () => requireUser(),
  component: Customers,
})

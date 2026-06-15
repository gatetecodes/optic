import { createFileRoute } from '@tanstack/react-router'

import { posCatalogQuerySchema } from '#/features/pos/query-schema'
import POS from '#/pages/POS'
import { requireUser } from '#/platform/auth/require-auth'

export const Route = createFileRoute('/pos')({
  validateSearch: posCatalogQuerySchema,
  beforeLoad: () => requireUser(),
  component: POS,
})

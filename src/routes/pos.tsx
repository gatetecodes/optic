import { createFileRoute } from '@tanstack/react-router'

import POS from '#/pages/POS'
import { requireUser } from '#/platform/auth/require-auth'

export const Route = createFileRoute('/pos')({
  beforeLoad: () => requireUser(),
  component: POS,
})

import { createFileRoute } from '@tanstack/react-router'

import LabTracker from '#/pages/LabTracker'
import { requireUser } from '#/platform/auth/require-auth'

export const Route = createFileRoute('/lab-tracker')({
  beforeLoad: () => requireUser(),
  component: LabTracker,
})

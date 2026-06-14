import { createFileRoute } from '@tanstack/react-router'

import { labTrackerQuerySchema } from '#/features/lab-tracker/query-schema'
import LabTracker from '#/pages/LabTracker'
import { requireUser } from '#/platform/auth/require-auth'

export const Route = createFileRoute('/lab-tracker')({
  validateSearch: labTrackerQuerySchema,
  beforeLoad: () => requireUser(),
  component: LabTracker,
})

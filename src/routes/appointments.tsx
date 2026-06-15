import { createFileRoute } from '@tanstack/react-router'

import { appointmentsQuerySchema } from '#/features/appointments/query-schema'
import Appointments from '#/pages/Appointments'
import { requireUser } from '#/platform/auth/require-auth'

export const Route = createFileRoute('/appointments')({
  validateSearch: appointmentsQuerySchema,
  beforeLoad: () => requireUser(),
  component: Appointments,
})

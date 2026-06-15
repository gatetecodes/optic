import { z } from 'zod'

export const appointmentsQuerySchema = z.object({
  search: z.string().default(''),
  status: z.enum(['all', 'SCHEDULED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).default('all'),
  type: z.enum(['all', 'CONSULTATION', 'PICKUP', 'SERVICE', 'WALK_IN']).default('all'),
})

export type AppointmentsQuery = z.infer<typeof appointmentsQuerySchema>

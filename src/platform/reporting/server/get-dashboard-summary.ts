import { createServerFn } from '@tanstack/react-start'

import { serverFunctionContextMiddleware } from '#/platform/core/request-context'
import { buildDashboardSummary } from '#/platform/reporting/dashboard'

export const getDashboardSummary = createServerFn({
  method: 'GET',
})
  .middleware([serverFunctionContextMiddleware])
  .handler(async ({ context }) => {
    return {
      ...buildDashboardSummary(),
      correlationId: context.correlationId,
    }
  })

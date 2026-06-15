import { createCsrfMiddleware, createMiddleware, createStart } from '@tanstack/react-start'

import { logger } from '#/infrastructure/observability/logger'
import { getCorrelationId } from '#/platform/core/correlation-id'

const requestLogger = createMiddleware().server(async ({ next, request }) => {
  const correlationId = getCorrelationId(request)
  const { pathname } = new URL(request.url)

  logger.info('request.received', {
    correlationId,
    method: request.method,
    pathname,
  })

  return next()
})

const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === 'serverFn',
})

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware, requestLogger],
}))

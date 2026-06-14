type LogLevel = 'info' | 'warn' | 'error'

function emit(level: LogLevel, message: string, context: Record<string, unknown> = {}) {
  const payload = JSON.stringify({
    level,
    message,
    ts: new Date().toISOString(),
    ...context,
  })

  const sink = level === 'error' ? console.error : level === 'warn' ? console.warn : console.info
  sink(payload)
}

export interface StructuredLogContext {
  correlationId?: string
  actorId?: string
  tenantId?: string
  branchId?: string
  route?: string
  outcome?: 'success' | 'failure'
  [key: string]: unknown
}

export const logger = {
  info(message: string, context?: Record<string, unknown>) {
    emit('info', message, context)
  },
  warn(message: string, context?: Record<string, unknown>) {
    emit('warn', message, context)
  },
  error(message: string, context?: Record<string, unknown>) {
    emit('error', message, context)
  },
}

export function logServerError(
  message: string,
  error: unknown,
  context: StructuredLogContext = {},
) {
  logger.error(message, {
    ...context,
    error:
      error instanceof Error
        ? {
            name: error.name,
            message: error.message,
            stack: error.stack,
          }
        : error,
  })
}

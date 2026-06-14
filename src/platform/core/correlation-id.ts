export const requestIdHeader = 'x-correlation-id'

export function createCorrelationId() {
  return crypto.randomUUID()
}

export function getCorrelationId(request: Request) {
  return request.headers.get(requestIdHeader) ?? createCorrelationId()
}

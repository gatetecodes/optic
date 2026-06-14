import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { platformModules } from '#/app/fixtures/platform-summary'

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: () =>
        json({
          status: 'ok',
          service: 'optic-platform',
          modules: platformModules.map((module) => module.name),
          timestamp: new Date().toISOString(),
        }),
    },
  },
})

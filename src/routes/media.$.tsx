import { createFileRoute } from '@tanstack/react-router'

import { createR2WorkerStorageClient } from '#/infrastructure/storage/r2-worker'

/**
 * Public proxy that streams an object from the R2 worker (which itself requires
 * an auth bearer the browser can't send). Used for non-sensitive assets such as
 * product images: <img src="/media/products/<uuid>.png" />.
 */
export const Route = createFileRoute('/media/$')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const key = (params as { _splat?: string })._splat
        if (!key) {
          return new Response('Not found', { status: 404 })
        }

        try {
          const storage = createR2WorkerStorageClient()
          const upstream = await storage.getSignedDownloadUrl(key)
          return new Response(upstream.body, {
            status: 200,
            headers: {
              'Content-Type': upstream.headers.get('content-type') ?? 'application/octet-stream',
              'Cache-Control': 'public, max-age=3600',
            },
          })
        } catch {
          return new Response('Not found', { status: 404 })
        }
      },
    },
  },
})

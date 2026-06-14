import { readServerEnv } from '#/shared/lib/server-env'

interface PutObjectInput {
  key: string
  body: BodyInit
  contentType: string
}

interface DeleteObjectInput {
  key: string
}

function createAuthHeaders(contentType?: string) {
  const env = readServerEnv()

  if (!env.R2_WORKER_URL || !env.R2_WORKER_AUTH_SECRET) {
    throw new Error('R2 worker storage is not configured. Set R2_WORKER_URL and R2_WORKER_AUTH_SECRET.')
  }

  return {
    url: env.R2_WORKER_URL.replace(/\/$/, ''),
    headers: {
      Authorization: `Bearer ${env.R2_WORKER_AUTH_SECRET}`,
      ...(contentType ? { 'Content-Type': contentType } : {}),
    },
  }
}

export function createR2WorkerStorageClient() {
  return {
    async putObject({ key, body, contentType }: PutObjectInput) {
      const { url, headers } = createAuthHeaders(contentType)
      const response = await fetch(`${url}/objects/${encodeURIComponent(key)}`, {
        method: 'PUT',
        headers,
        body,
      })

      if (!response.ok) {
        throw new Error(`Failed to upload object "${key}" to R2 worker.`)
      }

      return response
    },

    async getSignedDownloadUrl(key: string) {
      const { url, headers } = createAuthHeaders()
      const response = await fetch(`${url}/objects/${encodeURIComponent(key)}`, {
        method: 'GET',
        headers,
      })

      if (!response.ok) {
        throw new Error(`Failed to fetch object metadata for "${key}" from R2 worker.`)
      }

      return response
    },

    async deleteObject({ key }: DeleteObjectInput) {
      const { url, headers } = createAuthHeaders()
      const response = await fetch(`${url}/objects/${encodeURIComponent(key)}`, {
        method: 'DELETE',
        headers,
      })

      if (!response.ok) {
        throw new Error(`Failed to delete object "${key}" from R2 worker.`)
      }

      return response
    },
  }
}

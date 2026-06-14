import { randomUUID } from 'node:crypto'

import { createR2WorkerStorageClient } from '#/infrastructure/storage/r2-worker'

const EXT_BY_TYPE: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
}

/**
 * Decodes a base64 data URL and uploads it to the R2 worker, returning the
 * storage key (which the /media/$ route can stream back). Returns null when no
 * image data is provided.
 */
export async function uploadDataUrlImage(
  prefix: string,
  dataUrl: string | null | undefined,
): Promise<string | null> {
  if (!dataUrl) return null

  const match = /^data:(?<type>[^;]+);base64,(?<data>.+)$/s.exec(dataUrl)
  if (!match?.groups) {
    throw new Error('Invalid image data. Expected a base64 data URL.')
  }

  const contentType = match.groups.type
  const ext = EXT_BY_TYPE[contentType]
  if (!ext) {
    throw new Error(`Unsupported image type: ${contentType}`)
  }

  const body = Buffer.from(match.groups.data, 'base64')
  const key = `${prefix}/${randomUUID()}.${ext}`

  const storage = createR2WorkerStorageClient()
  await storage.putObject({ key, body, contentType })

  return key
}

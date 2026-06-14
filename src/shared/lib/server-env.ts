import { z } from 'zod'

const serverEnvSchema = z.object({
  APP_URL: z.string().url().default('http://localhost:3000'),
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(16),
  REDIS_URL: z.string().url().optional(),
  R2_WORKER_URL: z.string().url().optional(),
  R2_WORKER_AUTH_SECRET: z.string().min(1).optional(),
})

export function readServerEnv() {
  return serverEnvSchema.parse({
    APP_URL: process.env.APP_URL,
    DATABASE_URL: process.env.DATABASE_URL,
    SESSION_SECRET: process.env.SESSION_SECRET,
    REDIS_URL: process.env.REDIS_URL,
    R2_WORKER_URL: process.env.R2_WORKER_URL,
    R2_WORKER_AUTH_SECRET: process.env.R2_WORKER_AUTH_SECRET,
  })
}

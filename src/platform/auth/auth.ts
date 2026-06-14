import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { tanstackStartCookies } from 'better-auth/tanstack-start'

import { prisma } from '#/infrastructure/db/client'
import { readServerEnv } from '#/shared/lib/server-env'

const env = readServerEnv()

export const auth = betterAuth({
  appName: 'Optic Platform',
  baseURL: env.APP_URL,
  secret: env.SESSION_SECRET,
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  emailAndPassword: {
    enabled: true,
  },
  user: {
    modelName: 'user',
    fields: {
      name: 'displayName',
    },
  },
  session: {
    modelName: 'session',
  },
  account: {
    modelName: 'account',
  },
  verification: {
    modelName: 'verification',
  },
  plugins: [tanstackStartCookies()],
})

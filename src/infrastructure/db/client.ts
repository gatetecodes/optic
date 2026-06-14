import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

const globalForPrisma = globalThis as {
  prisma?: PrismaClient
  prismaPool?: Pool
}

function createPrismaPool() {
  const connectionString = process.env.DATABASE_URL

  if (!connectionString) {
    throw new Error('DATABASE_URL must be set before creating the Prisma PostgreSQL adapter.')
  }

  return new Pool({
    connectionString,
    max: 10,
  })
}

export function createPrismaClient() {
  const pool = globalForPrisma.prismaPool ?? createPrismaPool()

  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prismaPool = pool
  }

  return new PrismaClient({
    adapter: new PrismaPg(pool),
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  })
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}

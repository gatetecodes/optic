import { prisma } from '#/infrastructure/db/client'
import { auth } from '#/platform/auth/auth'
import { ensurePlatformAdminRole } from '#/platform/auth/rbac'
import { readServerEnv } from '#/shared/lib/server-env'

export interface BootstrapPlatformAdminInput {
  email: string
  name: string
  password: string
}

export interface EnsureCredentialUserInput {
  email: string
  name: string
  password: string
}

export async function ensureCredentialUser(input: EnsureCredentialUserInput) {
  const normalizedEmail = input.email.toLowerCase()
  const existingUser = await prisma.user.findUnique({
    where: {
      email: normalizedEmail,
    },
    include: {
      accounts: {
        where: {
          providerId: 'credential',
        },
      },
    },
  })

  if (existingUser) {
    if (existingUser.accounts.length === 0) {
      throw new Error(
        `User ${input.email} already exists without a Better Auth credential account. Resolve that user manually before reseeding.`,
      )
    }

    return existingUser
  }

  const env = readServerEnv()

  await auth.api.signUpEmail({
    headers: new Headers({
      origin: env.APP_URL,
    }),
    body: {
      email: normalizedEmail,
      name: input.name,
      password: input.password,
    },
  })

  return prisma.user.update({
    where: {
      email: normalizedEmail,
    },
    data: {
      status: 'ACTIVE',
      emailVerified: true,
      displayName: input.name,
    },
  })
}

export async function bootstrapPlatformAdmin(input: BootstrapPlatformAdminInput) {
  const role = await ensurePlatformAdminRole()
  const user = await ensureCredentialUser(input)

  await prisma.platformRoleAssignment.upsert({
    where: {
      userId_roleId: {
        userId: user.id,
        roleId: role.id,
      },
    },
    update: {},
    create: {
      userId: user.id,
      roleId: role.id,
    },
  })

  return user
}

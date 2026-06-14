import type { PermissionKey } from '#/platform/auth/permissions'

export interface AppSession {
  sessionId: string
  sessionToken: string
  userId: string
  expiresAt: string
  email: string
  displayName: string
  emailVerified: boolean
}

export interface AuthenticatedActor {
  kind: 'staff'
  userId: string
  email: string
  displayName: string
  status: 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED'
  isPlatformAdmin: boolean
}

export interface TenantContext {
  tenantId: string
  tenantSlug: string
  tenantName: string
  accessibleBranchIds: readonly string[]
  hasFullBranchAccess: boolean
}

export interface BranchContext {
  branchId: string
  branchCode: string
  branchName: string
}

export interface AuthorizationSnapshot {
  actorId: string
  isPlatformAdmin: boolean
  tenantId?: string
  branchIds: readonly string[]
  permissions: readonly PermissionKey[]
}

export interface AuditPayload {
  eventType: string
  entityType: string
  entityId: string
  actorId?: string
  tenantId?: string
  branchId?: string
  correlationId?: string
  beforeSnapshot?: Record<string, unknown> | null
  afterSnapshot?: Record<string, unknown> | null
  metadata?: Record<string, unknown> | null
}

export interface ResolvedAppContext {
  session: AppSession
  actor: AuthenticatedActor
  tenant: TenantContext | null
  branch: BranchContext | null
  authorization: AuthorizationSnapshot
}

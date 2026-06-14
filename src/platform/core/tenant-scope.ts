export interface TenantScope {
  tenantId: string
  branchId?: string | null
}

export interface TenantScopedRecord {
  tenantId: string
  branchId?: string | null
}

export function assertTenantScope<TRecord extends TenantScopedRecord>(
  record: TRecord,
  scope: TenantScope,
) {
  if (record.tenantId !== scope.tenantId) {
    throw new Error('Tenant scope mismatch.')
  }

  if (scope.branchId && record.branchId && record.branchId !== scope.branchId) {
    throw new Error('Branch scope mismatch.')
  }

  return record
}

export function filterByTenantScope<TRecord extends TenantScopedRecord>(
  records: readonly TRecord[],
  scope: TenantScope,
) {
  return records.filter((record) => {
    if (record.tenantId !== scope.tenantId) {
      return false
    }

    if (!scope.branchId) {
      return true
    }

    return record.branchId === scope.branchId
  })
}

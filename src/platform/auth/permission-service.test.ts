import { describe, expect, it } from 'vitest'

import { resolveActiveBranchSelection } from '#/platform/auth/permission-service'

const branches = [
  { id: 'branch-1', code: 'KGL-01', name: 'Kigali City' },
  { id: 'branch-2', code: 'KGL-02', name: 'Remera' },
]

describe('tenant branch selection', () => {
  it('prefers the branch requested in the URL', () => {
    const branch = resolveActiveBranchSelection(branches, 'branch-2', 'branch-1')

    expect(branch?.branchId).toBe('branch-2')
  })

  it('falls back to the preferred branch when no URL branch is provided', () => {
    const branch = resolveActiveBranchSelection(branches, undefined, 'branch-1')

    expect(branch?.branchId).toBe('branch-1')
  })

  it('falls back to the first accessible branch when preferences are missing', () => {
    const branch = resolveActiveBranchSelection(branches, undefined, undefined)

    expect(branch?.branchId).toBe('branch-1')
  })
})

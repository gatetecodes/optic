import { describe, expect, it } from 'vitest'

import { buildDataScope } from '#/platform/core/data-scope'

describe('data scope derivation', () => {
  it('keeps a membership branch as the active scope', () => {
    expect(
      buildDataScope(
        {
          tenantId: 'tenant-1',
          branchId: 'branch-2',
        },
        [{ id: 'branch-1' }, { id: 'branch-2' }],
      ),
    ).toEqual({
      tenantId: 'tenant-1',
      branchId: 'branch-2',
      branchIds: ['branch-2'],
    })
  })

  it('uses all active tenant branches when the membership is tenant-wide', () => {
    expect(
      buildDataScope(
        {
          tenantId: 'tenant-1',
          branchId: null,
        },
        [{ id: 'branch-1' }, { id: 'branch-2' }],
      ),
    ).toEqual({
      tenantId: 'tenant-1',
      branchId: 'branch-1',
      branchIds: ['branch-1', 'branch-2'],
    })
  })

  it('allows an empty branch list without fabricating a branch id', () => {
    expect(
      buildDataScope(
        {
          tenantId: 'tenant-1',
          branchId: null,
        },
        [],
      ),
    ).toEqual({
      tenantId: 'tenant-1',
      branchId: null,
      branchIds: [],
    })
  })
})

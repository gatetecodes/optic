import { describe, expect, it } from 'vitest'

import { agingBucketLabel } from '#/platform/reporting/server/get-aging-report'

describe('agingBucketLabel', () => {
  it('assigns 0–7 days bucket for fresh orders', () => {
    expect(agingBucketLabel(0)).toBe('0–7 days')
    expect(agingBucketLabel(3)).toBe('0–7 days')
    expect(agingBucketLabel(7)).toBe('0–7 days')
  })

  it('assigns 8–30 days bucket for orders in the middle range', () => {
    expect(agingBucketLabel(8)).toBe('8–30 days')
    expect(agingBucketLabel(15)).toBe('8–30 days')
    expect(agingBucketLabel(30)).toBe('8–30 days')
  })

  it('assigns 31–90 days bucket for overdue orders', () => {
    expect(agingBucketLabel(31)).toBe('31–90 days')
    expect(agingBucketLabel(60)).toBe('31–90 days')
    expect(agingBucketLabel(90)).toBe('31–90 days')
  })

  it('assigns 91+ days bucket for severely overdue orders', () => {
    expect(agingBucketLabel(91)).toBe('91+ days')
    expect(agingBucketLabel(180)).toBe('91+ days')
    expect(agingBucketLabel(365)).toBe('91+ days')
  })

  it('treats bucket boundaries as inclusive', () => {
    // exact boundary between 0–7 and 8–30
    expect(agingBucketLabel(7)).toBe('0–7 days')
    expect(agingBucketLabel(8)).toBe('8–30 days')
    // exact boundary between 31–90 and 91+
    expect(agingBucketLabel(90)).toBe('31–90 days')
    expect(agingBucketLabel(91)).toBe('91+ days')
  })
})

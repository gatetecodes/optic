import { describe, expect, it } from 'vitest'

import { computeSessionVariance } from '#/platform/sales/server/cash-session'

describe('computeSessionVariance', () => {
  it('reports zero variance when closing matches expected', () => {
    const result = computeSessionVariance(50_000, 120_000, 170_000)
    expect(result.expectedAmount).toBe(170_000)
    expect(result.varianceAmount).toBe(0)
  })

  it('reports a positive variance (surplus) when closing exceeds expected', () => {
    const result = computeSessionVariance(50_000, 120_000, 175_000)
    expect(result.expectedAmount).toBe(170_000)
    expect(result.varianceAmount).toBe(5_000)
  })

  it('reports a negative variance (shortage) when closing is below expected', () => {
    const result = computeSessionVariance(50_000, 120_000, 165_000)
    expect(result.expectedAmount).toBe(170_000)
    expect(result.varianceAmount).toBe(-5_000)
  })

  it('handles a session with no cash collected (opening-only)', () => {
    const result = computeSessionVariance(20_000, 0, 20_000)
    expect(result.expectedAmount).toBe(20_000)
    expect(result.varianceAmount).toBe(0)
  })

  it('handles a zero opening balance', () => {
    const result = computeSessionVariance(0, 80_000, 79_500)
    expect(result.expectedAmount).toBe(80_000)
    expect(result.varianceAmount).toBe(-500)
  })

  it('rounds variance to 2 decimal places', () => {
    // 170_000.005 closing → variance = 0.005 rounds to 0.01
    const result = computeSessionVariance(50_000, 120_000, 170_000.005)
    expect(result.varianceAmount).toBe(0.01)
  })
})

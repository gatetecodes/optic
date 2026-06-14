import { describe, expect, it } from 'vitest'

import { orderActivityText } from '#/platform/reporting/server/get-dashboard-data'

describe('orderActivityText', () => {
  it('maps collected orders to a pickup message', () => {
    expect(orderActivityText('COLLECTED', 'SO-1001')).toBe('Order #SO-1001 collected by patient')
  })

  it('maps ready orders to a readiness message', () => {
    expect(orderActivityText('READY', 'SO-1001')).toBe('Order #SO-1001 is ready for pickup')
  })

  it('maps in-fulfillment orders to a lab message', () => {
    expect(orderActivityText('IN_FULFILLMENT', 'SO-1002')).toBe('Order #SO-1002 sent to lab')
  })

  it('maps cancelled orders', () => {
    expect(orderActivityText('CANCELLED', 'SO-1003')).toBe('Order #SO-1003 was cancelled')
  })

  it('maps refunded orders', () => {
    expect(orderActivityText('REFUNDED', 'SO-1004')).toBe('Order #SO-1004 was refunded')
  })

  it('falls back to the created message for confirmed and draft orders', () => {
    expect(orderActivityText('CONFIRMED', 'SO-1001')).toBe('Order #SO-1001 created')
    expect(orderActivityText('DRAFT', 'SO-1005')).toBe('Order #SO-1005 created')
  })
})

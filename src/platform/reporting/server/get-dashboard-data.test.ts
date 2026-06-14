import { describe, expect, it } from 'vitest'

import { orderActivityText } from '#/platform/reporting/server/get-dashboard-data'

describe('dashboard activity text', () => {
  it('maps collected orders to a pickup message', () => {
    expect(orderActivityText('COLLECTED', 'SO-1001')).toBe('Order #SO-1001 collected by patient')
  })

  it('maps ready orders to a readiness message', () => {
    expect(orderActivityText('READY', 'SO-1001')).toBe('Order #SO-1001 is ready for pickup')
  })

  it('falls back to the created message for confirmed orders', () => {
    expect(orderActivityText('CONFIRMED', 'SO-1001')).toBe('Order #SO-1001 created')
  })
})

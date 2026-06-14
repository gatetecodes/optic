import { describe, expect, it } from 'vitest'

import {
  calculateOrderAmounts,
  resolveCapturedAmount,
  resolveRefundableAmount,
  resolveSettlementAmount,
  resolveOutstandingBalance,
  resolveSalesOrderStatus,
  requiresElevatedRefundApproval,
  REFUND_APPROVAL_THRESHOLD,
} from '#/platform/sales/lib/order-pricing'

describe('order pricing helpers', () => {
  it('calculates discount, tax, and total with rounded currency amounts', () => {
    expect(calculateOrderAmounts(100_000)).toEqual({
      subtotal: 100_000,
      discount: 5_000,
      tax: 17_100,
      total: 112_100,
    })
  })

  it('caps captured cash at the order total', () => {
    expect(
      resolveCapturedAmount({
        paymentMethod: 'cash',
        total: 112_100,
        cashReceived: 120_000,
      }),
    ).toBe(112_100)
  })

  it('supports partial insurance coverage', () => {
    expect(
      resolveCapturedAmount({
        paymentMethod: 'insurance',
        total: 112_100,
        insuranceCovered: 40_000,
      }),
    ).toBe(40_000)
  })

  it('returns the full amount for card and mobile money', () => {
    expect(
      resolveCapturedAmount({
        paymentMethod: 'card',
        total: 112_100,
      }),
    ).toBe(112_100)
    expect(
      resolveCapturedAmount({
        paymentMethod: 'momo',
        total: 112_100,
      }),
    ).toBe(112_100)
  })

  it('computes the outstanding balance after capture', () => {
    expect(resolveOutstandingBalance(112_100, 40_000)).toBe(72_100)
  })

  it('caps a settlement at the current outstanding balance', () => {
    expect(resolveSettlementAmount(72_100, 100_000)).toBe(72_100)
  })

  it('computes the remaining refundable amount', () => {
    expect(resolveRefundableAmount(112_100, 40_000)).toBe(72_100)
  })

  it('moves made-to-order sales into fulfillment', () => {
    expect(resolveSalesOrderStatus({ containsMadeToOrder: true })).toBe('IN_FULFILLMENT')
    expect(resolveSalesOrderStatus({ containsMadeToOrder: false })).toBe('CONFIRMED')
  })

  it('flags refunds above the approval threshold for elevated authorization', () => {
    expect(requiresElevatedRefundApproval(REFUND_APPROVAL_THRESHOLD)).toBe(false)
    expect(requiresElevatedRefundApproval(REFUND_APPROVAL_THRESHOLD + 1)).toBe(true)
    expect(requiresElevatedRefundApproval(10_000)).toBe(false)
  })
})

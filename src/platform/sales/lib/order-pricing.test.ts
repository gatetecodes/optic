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
  it('treats catalog prices as VAT-inclusive totals', () => {
    expect(calculateOrderAmounts(100_000)).toEqual({
      subtotal: 84_746,
      discount: 0,
      tax: 15_254,
      total: 100_000,
    })
  })

  it('caps captured cash at the order total', () => {
    expect(
      resolveCapturedAmount({
        paymentMethod: 'cash',
        total: 100_000,
        cashReceived: 120_000,
      }),
    ).toBe(100_000)
  })

  it('supports partial insurance coverage', () => {
    expect(
      resolveCapturedAmount({
        paymentMethod: 'insurance',
        total: 100_000,
        insuranceCovered: 40_000,
      }),
    ).toBe(40_000)
  })

  it('returns the full amount for card and mobile money', () => {
    expect(
      resolveCapturedAmount({
        paymentMethod: 'card',
        total: 100_000,
      }),
    ).toBe(100_000)
    expect(
      resolveCapturedAmount({
        paymentMethod: 'momo',
        total: 100_000,
      }),
    ).toBe(100_000)
  })

  it('computes the outstanding balance after capture', () => {
    expect(resolveOutstandingBalance(100_000, 40_000)).toBe(60_000)
  })

  it('caps a settlement at the current outstanding balance', () => {
    expect(resolveSettlementAmount(60_000, 100_000)).toBe(60_000)
  })

  it('computes the remaining refundable amount', () => {
    expect(resolveRefundableAmount(100_000, 40_000)).toBe(60_000)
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

export type CheckoutPaymentMethod = 'cash' | 'card' | 'insurance' | 'momo'

const DEFAULT_DISCOUNT_RATE = 0.05
const DEFAULT_TAX_RATE = 0.18

function roundCurrencyAmount(value: number) {
  return Math.round(Number.isFinite(value) ? value : 0)
}

export function calculateOrderAmounts(subtotal: number) {
  const safeSubtotal = roundCurrencyAmount(subtotal)
  const discount = roundCurrencyAmount(safeSubtotal * DEFAULT_DISCOUNT_RATE)
  const taxableSubtotal = Math.max(0, safeSubtotal - discount)
  const tax = roundCurrencyAmount(taxableSubtotal * DEFAULT_TAX_RATE)
  const total = taxableSubtotal + tax

  return {
    subtotal: safeSubtotal,
    discount,
    tax,
    total,
  }
}

export function resolveCapturedAmount(input: {
  paymentMethod: CheckoutPaymentMethod
  total: number
  cashReceived?: number
  insuranceCovered?: number
}) {
  const total = Math.max(0, roundCurrencyAmount(input.total))

  if (input.paymentMethod === 'cash') {
    return Math.min(total, Math.max(0, roundCurrencyAmount(input.cashReceived ?? 0)))
  }

  if (input.paymentMethod === 'insurance') {
    return Math.min(total, Math.max(0, roundCurrencyAmount(input.insuranceCovered ?? 0)))
  }

  return total
}

export function resolveOutstandingBalance(total: number, capturedAmount: number) {
  return Math.max(0, roundCurrencyAmount(total) - roundCurrencyAmount(capturedAmount))
}

export function resolveSettlementAmount(balanceAmount: number, requestedAmount: number) {
  return Math.min(
    Math.max(0, roundCurrencyAmount(balanceAmount)),
    Math.max(0, roundCurrencyAmount(requestedAmount)),
  )
}

export function resolveRefundableAmount(capturedAmount: number, refundedAmount: number) {
  return Math.max(0, roundCurrencyAmount(capturedAmount) - roundCurrencyAmount(refundedAmount))
}

/**
 * Refunds at or below this amount can be authorized by anyone holding the
 * `sales.refund` permission (e.g. a branch manager). Above it, a tenant-level
 * approver (`tenant.manage`) or platform admin is required (FR-049).
 */
export const REFUND_APPROVAL_THRESHOLD = 500_000

export function requiresElevatedRefundApproval(amount: number) {
  return roundCurrencyAmount(amount) > REFUND_APPROVAL_THRESHOLD
}

export function resolveSalesOrderStatus(input: { containsMadeToOrder: boolean }) {
  return input.containsMadeToOrder ? 'IN_FULFILLMENT' : 'CONFIRMED'
}

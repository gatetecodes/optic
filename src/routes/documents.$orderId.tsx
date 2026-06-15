import { createFileRoute, notFound } from '@tanstack/react-router'
import { Printer } from 'lucide-react'

import { CurrencyAmount } from '@/components/ui/currency-amount'
import { requireUser } from '#/platform/auth/require-auth'
import { getOrderDocument } from '#/platform/sales/server/order-documents'
import type { OrderDocument } from '#/platform/sales/server/order-documents'

const documentSearchSchema = (search: Record<string, unknown>): { kind: 'receipt' | 'invoice' } => ({
  kind: search.kind === 'invoice' ? 'invoice' : 'receipt',
})

export const Route = createFileRoute('/documents/$orderId')({
  validateSearch: documentSearchSchema,
  beforeLoad: () => requireUser(),
  loader: async ({ params }) => {
    const document = await getOrderDocument({ data: { orderId: params.orderId } })
    if (!document) throw notFound()
    return document
  },
  component: DocumentPage,
  notFoundComponent: () => (
    <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
      Document not found.
    </div>
  ),
})

const PAYMENT_LABEL: Record<string, string> = {
  CASH: 'Cash',
  CARD: 'Card',
  MOBILE_MONEY: 'Mobile Money',
  BANK_TRANSFER: 'Bank Transfer / Insurance',
  STORE_CREDIT: 'Store Credit',
}

function formatDateTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function DocumentPage() {
  const doc = Route.useLoaderData() as OrderDocument
  const { kind } = Route.useSearch()
  const isReceipt = kind === 'receipt'
  const title = isReceipt ? 'Receipt' : 'Invoice'

  return (
    <div className="min-h-screen bg-muted/40 py-8 px-4 print:bg-white print:py-0">
      {/* Toolbar (hidden when printing) */}
      <div className="max-w-2xl mx-auto mb-4 flex items-center justify-between print:hidden">
        <a href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
          ← Back to app
        </a>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-lg text-sm font-semibold text-white"
          style={{ background: '#1a4a6e' }}
        >
          <Printer className="w-4 h-4" /> Print / Save PDF
        </button>
      </div>

      {/* Document paper */}
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-border p-8 print:shadow-none print:border-0 print:rounded-none">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <img src="/images/optic_logo.svg" alt="" className="w-10 h-10 mb-2" />
            <h1 className="text-lg font-bold text-foreground" style={{ fontFamily: 'Sora, sans-serif' }}>
              {doc.tenantName}
            </h1>
            <p className="text-xs text-muted-foreground">
              {doc.branch.name}
              {doc.branch.city ? ` · ${doc.branch.city}` : ''}
              {doc.branch.phone ? ` · ${doc.branch.phone}` : ''}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
            <p className="text-base font-bold" style={{ color: '#2d8a9e', fontFamily: 'Sora, sans-serif' }}>
              {doc.orderNumber}
            </p>
            <p className="text-xs text-muted-foreground">{formatDateTime(doc.confirmedAt ?? doc.createdAt)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Billed to</p>
            <p className="font-semibold text-foreground">{doc.customer.name}</p>
            {doc.customer.code && <p className="text-xs text-muted-foreground">{doc.customer.code}</p>}
            {doc.customer.phone && <p className="text-xs text-muted-foreground">{doc.customer.phone}</p>}
            {doc.customer.email && <p className="text-xs text-muted-foreground">{doc.customer.email}</p>}
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Status</p>
            <p className="font-semibold text-foreground">{doc.status.replace(/_/g, ' ')}</p>
          </div>
        </div>

        <table className="w-full text-sm mb-6">
          <thead>
            <tr className="border-b-2 border-border text-left">
              <th className="py-2 font-semibold text-muted-foreground text-xs">Item</th>
              <th className="py-2 font-semibold text-muted-foreground text-xs text-center">Qty</th>
              <th className="py-2 font-semibold text-muted-foreground text-xs text-right">Unit</th>
              <th className="py-2 font-semibold text-muted-foreground text-xs text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {doc.lines.map((line, i) => (
              <tr key={i} className="border-b border-border">
                <td className="py-2 text-foreground">{line.description}</td>
                <td className="py-2 text-center text-muted-foreground">{line.quantity}</td>
                <td className="py-2 text-right text-muted-foreground">
                  <CurrencyAmount amount={line.unitPrice} currency={doc.currencyCode} />
                </td>
                <td className="py-2 text-right font-medium text-foreground">
                  <CurrencyAmount amount={line.totalAmount} currency={doc.currencyCode} amountClassName="font-medium" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="ml-auto w-full max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span><CurrencyAmount amount={doc.subtotal} currency={doc.currencyCode} /></span></div>
          {doc.discount > 0 && (
            <div className="flex justify-between" style={{ color: '#16a34a' }}>
              <span>Discount</span><span><CurrencyAmount amount={doc.discount} currency={doc.currencyCode} prefix="-" /></span>
            </div>
          )}
          <div className="flex justify-between"><span className="text-muted-foreground">VAT</span><span><CurrencyAmount amount={doc.tax} currency={doc.currencyCode} /></span></div>
          <div className="flex justify-between pt-1.5 border-t border-border font-bold text-base" style={{ color: '#0c2340' }}>
            <span>Total</span><span><CurrencyAmount amount={doc.total} currency={doc.currencyCode} amountClassName="font-bold" /></span>
          </div>
          <div className="flex justify-between text-xs pt-1"><span className="text-muted-foreground">Paid</span><span><CurrencyAmount amount={doc.deposit} currency={doc.currencyCode} /></span></div>
          {doc.balance > 0 && (
            <div className="flex justify-between text-sm font-semibold" style={{ color: '#d97706' }}>
              <span>Balance due</span><span><CurrencyAmount amount={doc.balance} currency={doc.currencyCode} amountClassName="font-semibold" /></span>
            </div>
          )}
        </div>

        {isReceipt && doc.payments.length > 0 && (
          <div className="mt-6 pt-4 border-t border-border">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Payments</p>
            {doc.payments.map((payment, i) => (
              <div key={i} className="flex justify-between text-xs text-muted-foreground">
                <span>{PAYMENT_LABEL[payment.method] ?? payment.method} · {formatDateTime(payment.capturedAt)}</span>
                <span><CurrencyAmount amount={payment.amount} currency={doc.currencyCode} /></span>
              </div>
            ))}
          </div>
        )}

        <p className="mt-8 text-center text-xs text-muted-foreground">
          {doc.branch.receiptFooter ?? 'Thank you for your business.'}
        </p>
      </div>
    </div>
  )
}

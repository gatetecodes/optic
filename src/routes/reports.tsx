import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Clock,
  DollarSign,
  FileText,
  Inbox,
  RefreshCw,
  TrendingDown,
} from 'lucide-react'

import AppLayout from '@/components/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CurrencyAmount } from '@/components/ui/currency-amount'
import { requireUser } from '#/platform/auth/require-auth'
import { getAgingReport } from '#/platform/reporting/server/get-aging-report'

export const Route = createFileRoute('/reports')({
  beforeLoad: () => requireUser(),
  component: ReportsPage,
})

const BUCKET_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  '0–7 days':   { bg: 'rgba(34,197,94,0.08)',   text: '#16a34a', border: 'rgba(34,197,94,0.2)' },
  '8–30 days':  { bg: 'rgba(245,158,11,0.08)',  text: '#d97706', border: 'rgba(245,158,11,0.2)' },
  '31–90 days': { bg: 'rgba(239,68,68,0.08)',   text: '#dc2626', border: 'rgba(239,68,68,0.2)' },
  '91+ days':   { bg: 'rgba(109,40,217,0.08)',  text: '#7c3aed', border: 'rgba(109,40,217,0.2)' },
}
const bucketColor = (label: string) =>
  BUCKET_COLORS[label] ?? { bg: 'rgba(45,138,158,0.08)', text: '#2d8a9e', border: 'rgba(45,138,158,0.2)' }

const STATUS_LABEL: Record<string, string> = {
  CONFIRMED: 'Confirmed',
  IN_FULFILLMENT: 'In Lab',
  READY: 'Ready',
}

function AgingBucketCard({
  label,
  count,
  totalBalance,
}: Readonly<{
  label: string
  count: number
  totalBalance: number
}>) {
  const c = bucketColor(label)
  return (
    <div
      className="rounded-2xl p-4 flex flex-col gap-2"
      style={{ background: c.bg, border: `1px solid ${c.border}` }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: c.text }}>
          {label}
        </span>
        <Badge
          variant="secondary"
          className="text-xs font-bold"
          style={{ background: c.border, color: c.text }}
        >
          {count} order{count === 1 ? '' : 's'}
        </Badge>
      </div>
      <div
        className="text-2xl font-bold"
        style={{ fontFamily: 'Sora, sans-serif', color: '#0c2340' }}
      >
        <CurrencyAmount amount={totalBalance} amountClassName="font-bold" />
      </div>
      <p className="text-xs text-muted-foreground">Outstanding balance</p>
    </div>
  )
}

function ReportsPage() {
  const { data: report, isPending, refetch, isRefetching } = useQuery({
    queryKey: ['aging-report'],
    queryFn: () => getAgingReport(),
  })

  const generatedAt = report?.generatedAt
    ? new Date(report.generatedAt).toLocaleString('en-RW', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '—'

  // Flatten all orders across buckets for the detail table
  const allOrders = report?.buckets.flatMap((b) => b.orders) ?? []
  const oldestFirst = [...allOrders].sort((a, b) => b.ageDays - a.ageDays)

  return (
    <AppLayout title="Reports" subtitle="Aging & Outstanding Balances">
      {/* Header */}
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h3
            className="text-lg font-bold text-foreground"
            style={{ fontFamily: 'Sora, sans-serif' }}
          >
            Accounts Receivable Aging
          </h3>
          <p className="text-sm text-muted-foreground">
            Pending orders with outstanding balances · as of {generatedAt}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 text-xs gap-1.5"
          onClick={() => { refetch().catch(() => null) }}
          disabled={isRefetching}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* KPI summary row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card className="shadow-sm">
          <CardContent className="p-4 flex items-start gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'rgba(45,138,158,0.1)' }}
            >
              <FileText className="w-5 h-5" style={{ color: '#2d8a9e' }} />
            </div>
            <div>
              <p
                className="text-2xl font-bold"
                style={{ fontFamily: 'Sora, sans-serif', color: '#0c2340' }}
              >
                {isPending ? '—' : (report?.totalPendingOrders ?? 0)}
              </p>
              <p className="text-xs font-semibold text-foreground">Pending Orders</p>
              <p className="text-xs text-muted-foreground">With outstanding balance</p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardContent className="p-4 flex items-start gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'rgba(239,68,68,0.1)' }}
            >
              <DollarSign className="w-5 h-5" style={{ color: '#ef4444' }} />
            </div>
            <div>
              <p
                className="text-2xl font-bold"
                style={{ fontFamily: 'Sora, sans-serif', color: '#0c2340' }}
              >
                {isPending ? '—' : <CurrencyAmount amount={report?.totalOutstandingBalance ?? 0} amountClassName="font-bold" />}
              </p>
              <p className="text-xs font-semibold text-foreground">Total Outstanding</p>
              <p className="text-xs text-muted-foreground">Across all pending orders</p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardContent className="p-4 flex items-start gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'rgba(245,158,11,0.1)' }}
            >
              <AlertTriangle className="w-5 h-5" style={{ color: '#f59e0b' }} />
            </div>
            <div>
              <p
                className="text-2xl font-bold"
                style={{ fontFamily: 'Sora, sans-serif', color: '#0c2340' }}
              >
                {isPending
                  ? '—'
                  : (report?.buckets.find((b) => b.label === '31–90 days')?.count ?? 0) +
                    (report?.buckets.find((b) => b.label === '91+ days')?.count ?? 0)}
              </p>
              <p className="text-xs font-semibold text-foreground">Overdue (31+ days)</p>
              <p className="text-xs text-muted-foreground">Require follow-up</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Aging bucket cards */}
      {isPending ? (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-muted" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          {report?.buckets.map((bucket) => (
            <AgingBucketCard
              key={bucket.label}
              label={bucket.label}
              count={bucket.count}
              totalBalance={bucket.totalBalance}
            />
          ))}
        </div>
      )}

      {/* Detail table */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3 flex flex-row items-center gap-2">
          <TrendingDown className="w-4 h-4" style={{ color: '#2d8a9e' }} />
          <CardTitle className="text-sm font-semibold" style={{ fontFamily: 'Sora, sans-serif' }}>
            Outstanding Orders — Oldest First
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {oldestFirst.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-center">
              <Inbox className="w-8 h-8 text-muted-foreground/50 mb-2" />
              <p className="text-sm font-medium text-foreground">No outstanding balances</p>
              <p className="text-xs text-muted-foreground">
                All confirmed orders have been fully settled.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    {['Order', 'Customer', 'Branch', 'Total', 'Balance Due', 'Age', 'Status'].map(
                      (h) => (
                        <th
                          key={h}
                          className="pb-2 text-left text-xs font-semibold text-muted-foreground pr-4"
                        >
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {oldestFirst.map((order) => {
                    const c = bucketColor(
                      report?.buckets.find(
                        (b) =>
                          order.ageDays >= b.minDays &&
                          (b.maxDays === null || order.ageDays <= b.maxDays),
                      )?.label ?? '',
                    )
                    return (
                      <tr key={order.id} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="py-2.5 pr-4">
                          <span
                            className="font-mono text-xs font-semibold"
                            style={{ color: '#2d8a9e' }}
                          >
                            #{order.orderNumber}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-foreground text-xs">
                          {order.customerName}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-muted-foreground">
                          {order.branchName}
                        </td>
                        <td className="py-2.5 pr-4 text-xs">
                          <CurrencyAmount amount={order.totalAmount} />
                        </td>
                        <td className="py-2.5 pr-4">
                          <span className="text-xs font-bold" style={{ color: '#dc2626' }}>
                            <CurrencyAmount amount={order.balanceAmount} amountClassName="font-bold" />
                          </span>
                        </td>
                        <td className="py-2.5 pr-4">
                          <span
                            className="inline-flex items-center gap-1 text-xs font-semibold rounded-full px-2 py-0.5"
                            style={{ background: c.bg, color: c.text }}
                          >
                            <Clock className="w-3 h-3" />
                            {order.ageDays}d
                          </span>
                        </td>
                        <td className="py-2.5">
                          <Badge variant="secondary" className="text-xs">
                            {STATUS_LABEL[order.status] ?? order.status}
                          </Badge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </AppLayout>
  )
}

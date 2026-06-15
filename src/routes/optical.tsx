import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { ArrowRight, CalendarClock, ClipboardList, Eye } from 'lucide-react'

import AppLayout from '@/components/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDate } from '@/features/customers/utils'
import { getCurrentUser } from '#/platform/auth/server/get-current-user'
import { listRecentPrescriptions } from '#/platform/customers/server/list-customers'
import { listAppointments } from '#/verticals/optical/appointments/server/appointments'
import { listLabOrders } from '#/verticals/optical/lab/server/list-lab-orders'

export const Route = createFileRoute('/optical')({
  beforeLoad: async () => {
    const user = await getCurrentUser()
    if (!user) throw redirect({ to: '/login' })
    if (!user.permissions.includes('tenant.manage')) throw redirect({ to: '/dashboard' })
  },
  component: ClinicalHub,
})

const ACTIVE_LAB_STATUSES = new Set([
  'AWAITING_STOCK',
  'IN_LAB',
  'QUALITY_CHECK',
  'READY_FOR_PICKUP',
  'REMAKE_IN_PROGRESS',
])

function isSameDay(isoString: string, reference: Date): boolean {
  const d = new Date(isoString)
  return (
    d.getFullYear() === reference.getFullYear() &&
    d.getMonth() === reference.getMonth() &&
    d.getDate() === reference.getDate()
  )
}

function statusTone(status: string): { bg: string; text: string } {
  if (status === 'CHECKED_IN') return { bg: 'rgba(45,138,158,0.12)', text: '#1a4a6e' }
  if (status === 'COMPLETED') return { bg: 'rgba(34,197,94,0.1)', text: '#15803d' }
  if (status === 'CANCELLED' || status === 'NO_SHOW') return { bg: 'rgba(239,68,68,0.1)', text: '#dc2626' }
  return { bg: 'rgba(148,163,184,0.14)', text: '#475569' }
}

function labStageTone(status: string): { bg: string; text: string } {
  if (status === 'READY_FOR_PICKUP') return { bg: 'rgba(34,197,94,0.1)', text: '#15803d' }
  if (status === 'REMAKE_IN_PROGRESS') return { bg: 'rgba(245,158,11,0.1)', text: '#d97706' }
  if (status === 'QUALITY_CHECK') return { bg: 'rgba(8,145,178,0.1)', text: '#0891b2' }
  return { bg: 'rgba(45,138,158,0.1)', text: '#2d8a9e' }
}

function ClinicalHub() {
  const today = useMemo(() => new Date(), [])

  const { data: allAppointments = [] } = useQuery({
    queryKey: ['hub-appointments'],
    queryFn: () => listAppointments({ data: { search: '', status: 'all', type: 'all' } }),
  })

  const { data: labResult } = useQuery({
    queryKey: ['hub-lab-orders'],
    queryFn: () =>
      listLabOrders({
        data: {
          search: '',
          status: 'all',
          priority: 'all',
          due: 'all',
          sortBy: 'dueDate',
          sortDirection: 'asc',
          page: 1,
          pageSize: 50,
        },
      }),
  })

  const { data: recentRx = [] } = useQuery({
    queryKey: ['hub-recent-rx'],
    queryFn: () => listRecentPrescriptions(),
  })

  const todayVisits = useMemo(
    () =>
      allAppointments.filter(
        (a) =>
          a.status === 'CHECKED_IN' ||
          (a.status === 'SCHEDULED' && isSameDay(a.startsAt, today)),
      ),
    [allAppointments, today],
  )

  const activeLabOrders = useMemo(
    () => (labResult?.rows ?? []).filter((o) => ACTIVE_LAB_STATUSES.has(o.status)),
    [labResult],
  )

  return (
    <AppLayout title="Clinical Hub" subtitle="Today's at-a-glance view for the optical team">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">

        {/* Today's Visits */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[#2d8a9e]" />
                <CardTitle className="text-sm font-semibold" style={{ fontFamily: 'Sora, sans-serif' }}>
                  Today's Visits
                </CardTitle>
              </div>
              <Link to="/appointments" className="flex items-center gap-1 text-[11px] text-[#2d8a9e] hover:underline">
                All <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{todayVisits.length} scheduled or checked in</p>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {todayVisits.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
                <p className="text-xs text-muted-foreground">No visits scheduled for today.</p>
              </div>
            ) : (
              todayVisits.map((visit) => {
                const tone = statusTone(visit.status)
                return (
                  <div key={visit.id} className="flex items-center justify-between rounded-lg border border-border p-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">{visit.customerName}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {visit.appointmentType.replaceAll('_', ' ')} · {formatDate(visit.startsAt)}
                      </p>
                    </div>
                    <span
                      className="ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{ background: tone.bg, color: tone.text }}
                    >
                      {visit.status.replaceAll('_', ' ')}
                    </span>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>

        {/* Active Lab Orders */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-[#2d8a9e]" />
                <CardTitle className="text-sm font-semibold" style={{ fontFamily: 'Sora, sans-serif' }}>
                  Active Lab Orders
                </CardTitle>
              </div>
              <Link to="/lab-tracker" className="flex items-center gap-1 text-[11px] text-[#2d8a9e] hover:underline">
                All <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{activeLabOrders.length} in progress</p>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {activeLabOrders.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
                <p className="text-xs text-muted-foreground">No active lab orders.</p>
              </div>
            ) : (
              activeLabOrders.slice(0, 8).map((order) => {
                const tone = labStageTone(order.status)
                return (
                  <div key={order.id} className="flex items-center justify-between rounded-lg border border-border p-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">{order.patient}</p>
                      <p className="text-[10px] text-muted-foreground truncate">
                        {order.orderRef} · {order.frame}
                      </p>
                    </div>
                    <span
                      className="ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{ background: tone.bg, color: tone.text }}
                    >
                      {order.status.replaceAll('_', ' ')}
                    </span>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>

        {/* Recent Prescriptions */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-[#2d8a9e]" />
                <CardTitle className="text-sm font-semibold" style={{ fontFamily: 'Sora, sans-serif' }}>
                  Recent Prescriptions
                </CardTitle>
              </div>
              <Link to="/customers" className="flex items-center gap-1 text-[11px] text-[#2d8a9e] hover:underline">
                All <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">Last {recentRx.length} recorded</p>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {recentRx.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
                <p className="text-xs text-muted-foreground">No prescriptions on record.</p>
              </div>
            ) : (
              recentRx.map((rx) => (
                <div key={rx.id} className="flex items-center justify-between rounded-lg border border-border p-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{rx.patientName}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {formatDate(rx.date)} · v{rx.version} · OD {rx.od_sph} / OS {rx.os_sph}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className="ml-2 shrink-0 text-[10px]"
                  >
                    {rx.sourceType}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

      </div>
    </AppLayout>
  )
}

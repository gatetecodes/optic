import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import {
  CalendarClock,
  CheckCircle2,
  Loader2,
  MoreHorizontal,
  Plus,
  Search,
  ShoppingCart,
  UserPlus,
  XCircle,
} from 'lucide-react'

import AppLayout from '@/components/AppLayout'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { TIER_COLOR } from '@/features/pos/types'
import { formatDate } from '@/features/customers/utils'
import { searchPosCustomers } from '#/platform/catalog/server/pos-data'
import type { PosCustomer } from '#/platform/catalog/server/pos-data'
import {
  cancelAppointment,
  checkInAppointment,
  completeAppointment,
  createAppointment,
  createWalkInVisit,
  listAppointments,
  noShowAppointment,
} from '#/verticals/optical/appointments/server/appointments'
import type { AppointmentListRow } from '#/verticals/optical/appointments/server/appointments'

const appointmentsRouteApi = getRouteApi('/appointments')

function statusTone(status: AppointmentListRow['status']) {
  switch (status) {
    case 'CHECKED_IN':
      return { bg: 'rgba(45,138,158,0.12)', text: '#1a4a6e' }
    case 'COMPLETED':
      return { bg: 'rgba(34,197,94,0.1)', text: '#15803d' }
    case 'CANCELLED':
      return { bg: 'rgba(239,68,68,0.1)', text: '#dc2626' }
    default:
      return { bg: 'rgba(148,163,184,0.14)', text: '#475569' }
  }
}

function AppointmentDialog({
  mode,
  open,
  onClose,
  onSaved,
}: {
  mode: 'scheduled' | 'walk-in'
  open: boolean
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<PosCustomer | null>(
    null,
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    appointmentType: 'CONSULTATION',
    startsAt: '',
    endsAt: '',
    notes: '',
    firstName: '',
    lastName: '',
    phone: '',
  })

  const { data: results = [], isPending } = useQuery({
    queryKey: ['appointment-customer-search', search],
    queryFn: () => searchPosCustomers({ data: { query: search } }),
    enabled: open && mode === 'scheduled',
  })

  const reset = () => {
    setSearch('')
    setSelectedCustomer(null)
    setSaving(false)
    setError(null)
    setForm({
      appointmentType: 'CONSULTATION',
      startsAt: '',
      endsAt: '',
      notes: '',
      firstName: '',
      lastName: '',
      phone: '',
    })
    onClose()
  }

  const handleSave = async () => {
    setSaving(true)
    setError(null)

    try {
      if (mode === 'scheduled') {
        if (!selectedCustomer) {
          throw new Error('Select a customer first.')
        }

        if (!form.startsAt.trim()) {
          throw new Error('Select an appointment start time.')
        }

        const startsAt = new Date(form.startsAt)
        if (Number.isNaN(startsAt.getTime())) {
          throw new Error('Enter a valid appointment start time.')
        }

        await createAppointment({
          data: {
            customerId: selectedCustomer.id,
            appointmentType: form.appointmentType as
              | 'CONSULTATION'
              | 'PICKUP'
              | 'SERVICE'
              | 'WALK_IN',
            startsAt: startsAt.toISOString(),
            endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
            notes: form.notes || null,
          },
        })
      } else {
        if (!form.firstName.trim()) {
          throw new Error('Enter the walk-in patient first name.')
        }

        if (!form.lastName.trim()) {
          throw new Error('Enter the walk-in patient last name.')
        }

        await createWalkInVisit({
          data: {
            firstName: form.firstName.trim(),
            lastName: form.lastName.trim(),
            phone: form.phone || null,
            notes: form.notes || null,
          },
        })
      }

      await Promise.all([
        onSaved(),
        queryClient.invalidateQueries({ queryKey: ['dashboard-data'] }),
      ])
      reset()
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Could not save appointment.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'Sora, sans-serif' }}>
            {mode === 'scheduled'
              ? 'Schedule Appointment'
              : 'Create Walk-In Visit'}
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            {mode === 'scheduled'
              ? 'Book a consultation, pickup, or service visit.'
              : 'Check in a walk-in patient at the front desk.'}
          </p>
        </DialogHeader>

        <div className="space-y-3 py-2">
          {mode === 'scheduled' ? (
            <>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Customer</Label>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search customer..."
                    className="h-9 pl-8 text-sm"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
              </div>

              <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
                {isPending ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    Searching…
                  </p>
                ) : results.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    No customers found.
                  </p>
                ) : (
                  results.map((customer) => (
                    <button
                      key={customer.id}
                      type="button"
                      onClick={() => setSelectedCustomer(customer)}
                      className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-muted"
                    >
                      <Avatar className="h-8 w-8">
                        <AvatarFallback
                          style={{ background: '#1a4a6e', color: 'white' }}
                          className="text-xs"
                        >
                          {customer.initials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {customer.name}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {customer.phone ?? customer.code ?? '—'}
                        </p>
                      </div>
                      {customer.tier ? (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{
                            background: 'rgba(45,138,158,0.1)',
                            color: TIER_COLOR[customer.tier] ?? '#64748b',
                          }}
                        >
                          {customer.tier}
                        </span>
                      ) : null}
                    </button>
                  ))
                )}
              </div>

              {selectedCustomer ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  Selected:{' '}
                  <span className="font-semibold">{selectedCustomer.name}</span>
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">Visit Type</Label>
                  <Select
                    value={form.appointmentType}
                    onValueChange={(value) =>
                      setForm((current) => ({
                        ...current,
                        appointmentType: value,
                      }))
                    }
                  >
                    <SelectTrigger className="h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CONSULTATION" className="text-sm">
                        Consultation
                      </SelectItem>
                      <SelectItem value="PICKUP" className="text-sm">
                        Pickup
                      </SelectItem>
                      <SelectItem value="SERVICE" className="text-sm">
                        Service
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">Start</Label>
                  <Input
                    type="datetime-local"
                    className="h-9 text-sm"
                    value={form.startsAt}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        startsAt: event.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">End (Optional)</Label>
                <Input
                  type="datetime-local"
                  className="h-9 text-sm"
                  value={form.endsAt}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      endsAt: event.target.value,
                    }))
                  }
                />
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">First Name</Label>
                <Input
                  className="h-9 text-sm"
                  value={form.firstName}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      firstName: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Last Name</Label>
                <Input
                  className="h-9 text-sm"
                  value={form.lastName}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      lastName: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="col-span-2 space-y-1">
                <Label className="text-xs font-semibold">Phone</Label>
                <Input
                  className="h-9 text-sm"
                  value={form.phone}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      phone: event.target.value,
                    }))
                  }
                />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Notes</Label>
            <textarea
              className="w-full resize-none rounded-lg border border-border p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2d8a9e]"
              rows={3}
              value={form.notes}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  notes: event.target.value,
                }))
              }
            />
          </div>

          {error ? <p className="text-xs text-red-600">{error}</p> : null}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={reset}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving}
            style={{ background: '#2d8a9e', color: 'white' }}
          >
            {saving ? (
              <>
                <Loader2 className="mr-1 h-3 w-3 animate-spin" /> Saving...
              </>
            ) : (
              <>
                <Plus className="mr-1 h-3 w-3" /> Save
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function Appointments() {
  const navigate = useNavigate({ from: '/appointments' })
  const queryClient = useQueryClient()
  const query = appointmentsRouteApi.useSearch()
  const [scheduledOpen, setScheduledOpen] = useState(false)
  const [walkInOpen, setWalkInOpen] = useState(false)
  const [processingId, setProcessingId] = useState<string | null>(null)

  const { data: appointments = [], isPending } = useQuery({
    queryKey: ['appointments', query],
    queryFn: () => listAppointments({ data: query }),
  })

  const grouped = useMemo(() => {
    const upcoming = appointments.filter(
      (appointment) => appointment.status === 'SCHEDULED',
    )
    const active = appointments.filter(
      (appointment) => appointment.status === 'CHECKED_IN',
    )
    const closed = appointments.filter((appointment) =>
      ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(appointment.status),
    )
    return { upcoming, active, closed }
  }, [appointments])

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['appointments'] })
  }

  const handleLifecycle = async (
    id: string,
    action: 'checkIn' | 'complete' | 'cancel' | 'noShow',
  ) => {
    setProcessingId(id)
    try {
      if (action === 'checkIn') {
        await checkInAppointment({ data: { id } })
      } else if (action === 'complete') {
        await completeAppointment({ data: { id } })
      } else if (action === 'noShow') {
        await noShowAppointment({ data: { id } })
      } else {
        await cancelAppointment({ data: { id } })
      }

      await Promise.all([
        refresh(),
        queryClient.invalidateQueries({ queryKey: ['dashboard-data'] }),
      ])
    } finally {
      setProcessingId(null)
    }
  }

  return (
    <AppLayout
      title="Appointments"
      subtitle="Consultations, pickups, service visits, and walk-ins"
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-64 max-w-full">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query.search}
            placeholder="Search patient or phone..."
            className="h-9 pl-9 text-sm"
            onChange={(event) =>
              navigate({
                search: (previous) => ({
                  ...previous,
                  search: event.target.value,
                }),
              })
            }
          />
        </div>

        <Select
          value={query.type}
          onValueChange={(value) =>
            navigate({
              search: (previous) => ({
                ...previous,
                type: value as typeof previous.type,
              }),
            })
          }
        >
          <SelectTrigger className="h-9 w-[150px] text-sm">
            <SelectValue placeholder="Visit type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="CONSULTATION">Consultation</SelectItem>
            <SelectItem value="PICKUP">Pickup</SelectItem>
            <SelectItem value="SERVICE">Service</SelectItem>
            <SelectItem value="WALK_IN">Walk-in</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={query.status}
          onValueChange={(value) =>
            navigate({
              search: (previous) => ({
                ...previous,
                status: value as typeof previous.status,
              }),
            })
          }
        >
          <SelectTrigger className="h-9 w-[150px] text-sm">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="SCHEDULED">Scheduled</SelectItem>
            <SelectItem value="CHECKED_IN">Checked In</SelectItem>
            <SelectItem value="COMPLETED">Completed</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
          </SelectContent>
        </Select>

        <div className="ml-auto flex gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-9 text-sm"
            onClick={() => setWalkInOpen(true)}
          >
            <UserPlus className="mr-1 h-4 w-4" /> Walk-In
          </Button>
          <Button
            size="sm"
            className="h-9 text-sm"
            style={{ background: '#2d8a9e', color: 'white' }}
            onClick={() => setScheduledOpen(true)}
          >
            <Plus className="mr-1 h-4 w-4" /> Schedule
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {[
          { key: 'upcoming', label: 'Upcoming', rows: grouped.upcoming },
          { key: 'active', label: 'Checked In', rows: grouped.active },
          {
            key: 'closed',
            label: 'Completed & Cancelled',
            rows: grouped.closed,
          },
        ].map((group) => (
          <Card key={group.key} className="shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle
                    className="text-sm font-semibold"
                    style={{ fontFamily: 'Sora, sans-serif' }}
                  >
                    {group.label}
                  </CardTitle>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {group.rows.length} visits
                  </p>
                </div>
                <div
                  className="rounded-full px-2 py-1 text-[11px] font-semibold"
                  style={{ background: '#f1f5f9', color: '#334155' }}
                >
                  {group.rows.length}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              {isPending ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  Loading visits…
                </div>
              ) : group.rows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
                  <CalendarClock className="mx-auto mb-2 h-4 w-4 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">
                    No visits in this section.
                  </p>
                </div>
              ) : (
                group.rows.map((appointment) => {
                  const tone = statusTone(appointment.status)
                  return (
                    <div
                      key={appointment.id}
                      className="rounded-xl border border-border p-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            {appointment.customerName}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {appointment.phone ?? 'No phone'} ·{' '}
                            {formatDate(appointment.startsAt)}
                          </p>
                        </div>
                        <span
                          className="rounded-full px-2 py-1 text-[10px] font-bold"
                          style={{ background: tone.bg, color: tone.text }}
                        >
                          {appointment.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-foreground">
                            {appointment.appointmentType.replace('_', ' ')}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {appointment.staffName ?? 'Front desk'}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {appointment.status === 'SCHEDULED' ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                disabled={processingId === appointment.id}
                                onClick={() =>
                                  void handleLifecycle(
                                    appointment.id,
                                    'checkIn',
                                  )
                                }
                              >
                                Check In
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 w-7 p-0"
                                    disabled={processingId === appointment.id}
                                  >
                                    <MoreHorizontal className="h-3.5 w-3.5" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    className="text-amber-700 text-xs"
                                    onClick={() =>
                                      void handleLifecycle(
                                        appointment.id,
                                        'noShow',
                                      )
                                    }
                                  >
                                    No Show
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="text-red-600 text-xs"
                                    onClick={() =>
                                      void handleLifecycle(
                                        appointment.id,
                                        'cancel',
                                      )
                                    }
                                  >
                                    Cancel
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </>
                          ) : null}
                          {appointment.status === 'CHECKED_IN' ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                onClick={() => {
                                  navigate({
                                    to: '/pos',
                                    search: {
                                      customerId: appointment.customerId,
                                    },
                                  })
                                }}
                              >
                                <ShoppingCart className="mr-1 h-3 w-3" /> Start
                                Sale
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 w-7 p-0"
                                    disabled={processingId === appointment.id}
                                  >
                                    <MoreHorizontal className="h-3.5 w-3.5" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    className="text-xs"
                                    onClick={() =>
                                      void handleLifecycle(
                                        appointment.id,
                                        'complete',
                                      )
                                    }
                                  >
                                    <CheckCircle2 className="mr-2 h-3.5 w-3.5" />{' '}
                                    Complete
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="text-red-600 text-xs"
                                    onClick={() =>
                                      void handleLifecycle(
                                        appointment.id,
                                        'cancel',
                                      )
                                    }
                                  >
                                    <XCircle className="mr-2 h-3.5 w-3.5" />
                                    Cancel
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </>
                          ) : null}
                        </div>
                      </div>
                      {appointment.notes ? (
                        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                          {appointment.notes}
                        </p>
                      ) : null}
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <AppointmentDialog
        mode="scheduled"
        open={scheduledOpen}
        onClose={() => setScheduledOpen(false)}
        onSaved={refresh}
      />
      <AppointmentDialog
        mode="walk-in"
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        onSaved={refresh}
      />
    </AppLayout>
  )
}

import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useState, useTransition } from 'react'
import {
  Building2,
  Users,
  GitBranch,
  PlusCircle,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  Globe,
} from 'lucide-react'

import AppLayout from '@/components/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getCurrentUser } from '#/platform/auth/server/get-current-user'
import {
  createTenant,
  loadPlatformAdminOverview,
} from '#/platform/tenants/server/admin'
import { verticalModuleCatalog } from '#/shared/contracts/workflows'

export const Route = createFileRoute('/platform')({
  beforeLoad: async () => {
    const user = await getCurrentUser()
    if (!user) throw redirect({ to: '/login' })
    if (!user.isPlatformAdmin) throw redirect({ to: '/dashboard' })
  },
  component: PlatformAdminPage,
})

// ── Status badge ──────────────────────────────────────────────────────────────

const STATUS_MAP: Record<string, { label: string; icon: typeof CheckCircle2; color: string; bg: string }> = {
  ACTIVE:    { label: 'Active',    icon: CheckCircle2, color: '#16a34a', bg: 'rgba(34,197,94,0.1)' },
  SUSPENDED: { label: 'Suspended', icon: Clock,        color: '#d97706', bg: 'rgba(245,158,11,0.1)' },
  ARCHIVED:  { label: 'Archived',  icon: XCircle,      color: '#6b7280', bg: 'rgba(107,114,128,0.1)' },
}
const statusFor = (s: string) => STATUS_MAP[s] ?? STATUS_MAP['ACTIVE']

// ── New Tenant Form ───────────────────────────────────────────────────────────

const EMPTY_FORM = {
  tenantName: '',
  tenantSlug: '',
  timezone: 'Africa/Kigali',
  currencyCode: 'RWF',
  ownerName: '',
  ownerEmail: '',
  verticals: ['optical'] as string[],
}

function NewTenantDialog({
  open,
  onClose,
  onCreated,
}: Readonly<{
  open: boolean
  onClose: () => void
  onCreated: (link: string) => void
}>) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const set = <K extends keyof typeof EMPTY_FORM>(key: K, value: (typeof EMPTY_FORM)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    startTransition(() => {
      createTenant({ data: form })
        .then((payload) => {
          onCreated(payload.ownerInvitationLink)
          setForm(EMPTY_FORM)
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Failed to create tenant.')
        })
    })
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'Sora, sans-serif' }}>New Tenant</DialogTitle>
          <p className="text-xs text-muted-foreground">
            Create a tenant and generate an owner invitation link.
          </p>
        </DialogHeader>

        <form id="new-tenant-form" onSubmit={handleSubmit} className="space-y-3 py-1">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Tenant Name</Label>
              <Input
                className="h-9 text-sm"
                placeholder="Luma Optical"
                value={form.tenantName}
                onChange={(e) => set('tenantName', e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Slug</Label>
              <Input
                className="h-9 text-sm"
                placeholder="luma-optical"
                value={form.tenantSlug}
                onChange={(e) => set('tenantSlug', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Currency</Label>
              <Input
                className="h-9 text-sm uppercase"
                placeholder="RWF"
                value={form.currencyCode}
                onChange={(e) => set('currencyCode', e.target.value)}
                maxLength={3}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Timezone</Label>
              <Input
                className="h-9 text-sm"
                placeholder="Africa/Kigali"
                value={form.timezone}
                onChange={(e) => set('timezone', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Owner Name</Label>
              <Input
                className="h-9 text-sm"
                placeholder="Jane Doe"
                value={form.ownerName}
                onChange={(e) => set('ownerName', e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Owner Email</Label>
              <Input
                type="email"
                className="h-9 text-sm"
                placeholder="jane@example.com"
                value={form.ownerEmail}
                onChange={(e) => set('ownerEmail', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Verticals</Label>
            <div className="flex flex-wrap gap-2">
              {verticalModuleCatalog.map((v) => {
                const checked = form.verticals.includes(v)
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() =>
                      set(
                        'verticals',
                        checked ? form.verticals.filter((x) => x !== v) : [...form.verticals, v],
                      )
                    }
                    className="h-7 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer border"
                    style={
                      checked
                        ? { background: 'rgba(45,138,158,0.15)', color: '#2d8a9e', borderColor: '#2d8a9e' }
                        : { background: 'transparent', color: '#94a3b8', borderColor: '#e2e8f0' }
                    }
                  >
                    {v}
                  </button>
                )
              })}
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-600 rounded-lg p-2.5" style={{ background: 'rgba(239,68,68,0.06)' }}>
              {error}
            </p>
          )}
        </form>

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button
            form="new-tenant-form"
            type="submit"
            size="sm"
            disabled={isPending}
            style={{ background: '#2d8a9e', color: 'white' }}
          >
            {isPending ? (
              <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Creating…</>
            ) : (
              <><PlusCircle className="w-3 h-3 mr-1" /> Create Tenant</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Invite Link result ────────────────────────────────────────────────────────

function InviteLinkCard({ link, onDismiss }: Readonly<{ link: string; onDismiss: () => void }>) {
  return (
    <div
      className="mb-6 rounded-2xl p-4 flex items-start gap-3"
      style={{ background: 'rgba(34,197,94,0.07)', border: '1px solid rgba(34,197,94,0.25)' }}
    >
      <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" style={{ color: '#16a34a' }} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground mb-1">Tenant created — share this invitation link</p>
        <p className="text-xs break-all rounded-lg px-2.5 py-1.5 font-mono" style={{ background: 'rgba(255,255,255,0.7)', color: '#0c2340' }}>
          {link}
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="text-xs font-semibold shrink-0 cursor-pointer"
        style={{ color: '#16a34a' }}
      >
        Dismiss
      </button>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

function PlatformAdminPage() {
  const router = useRouter()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [inviteLink, setInviteLink] = useState<string | null>(null)

  const { data: user } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => getCurrentUser(),
  })

  const { data, isPending, refetch } = useQuery({
    queryKey: ['platform-overview'],
    queryFn: () => loadPlatformAdminOverview(),
  })

  const tenants = data?.tenants ?? []

  const totalBranches = tenants.reduce((sum, t) => sum + t._count.branches, 0)
  const totalStaff = tenants.reduce((sum, t) => sum + t._count.memberships, 0)
  const activeTenants = tenants.filter((t) => t.status === 'ACTIVE').length

  const handleCreated = (link: string) => {
    setDialogOpen(false)
    setInviteLink(link)
    router.invalidate().catch(() => null)
    refetch().catch(() => null)
  }

  const kpis = [
    {
      label: 'Total Tenants',
      value: isPending ? '—' : tenants.length,
      sub: `${activeTenants} active`,
      icon: Globe,
      color: '#2d8a9e',
      bg: 'rgba(45,138,158,0.1)',
    },
    {
      label: 'Total Branches',
      value: isPending ? '—' : totalBranches,
      sub: 'Across all tenants',
      icon: GitBranch,
      color: '#8b5cf6',
      bg: 'rgba(139,92,246,0.1)',
    },
    {
      label: 'Total Staff',
      value: isPending ? '—' : totalStaff,
      sub: 'Active memberships',
      icon: Users,
      color: '#f59e0b',
      bg: 'rgba(245,158,11,0.1)',
    },
  ]

  return (
    <AppLayout title="Platform Administration" subtitle="Tenant governance workspace">
      {/* Greeting */}
      <div className="mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h3
            className="text-lg font-bold text-foreground"
            style={{ fontFamily: 'Sora, sans-serif' }}
          >
            {user ? `Welcome, ${user.displayName.split(/\s+/)[0]}` : 'Platform Administration'}
          </h3>
          <p className="text-sm text-muted-foreground">
            Manage tenants, review health, and issue invitations from here.
          </p>
        </div>
        <Button
          size="sm"
          className="h-9 gap-1.5 cursor-pointer"
          style={{ background: '#2d8a9e', color: 'white' }}
          onClick={() => setDialogOpen(true)}
        >
          <PlusCircle className="w-4 h-4" />
          New Tenant
        </Button>
      </div>

      {/* Invite link banner */}
      {inviteLink && (
        <InviteLinkCard link={inviteLink} onDismiss={() => setInviteLink(null)} />
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <Card key={kpi.label} className="shadow-sm">
              <CardContent className="p-4 flex items-start gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: kpi.bg }}
                >
                  <Icon className="w-5 h-5" style={{ color: kpi.color }} />
                </div>
                <div>
                  <p
                    className="text-2xl font-bold"
                    style={{ fontFamily: 'Sora, sans-serif', color: '#0c2340' }}
                  >
                    {kpi.value}
                  </p>
                  <p className="text-xs font-semibold text-foreground">{kpi.label}</p>
                  <p className="text-xs text-muted-foreground">{kpi.sub}</p>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Tenant list */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4" style={{ color: '#2d8a9e' }} />
            <CardTitle className="text-sm font-semibold" style={{ fontFamily: 'Sora, sans-serif' }}>
              Tenants
            </CardTitle>
            {!isPending && (
              <Badge variant="secondary" className="text-xs">
                {tenants.length}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {isPending && (
            <div className="py-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading tenants…
            </div>
          )}
          {!isPending && tenants.length === 0 && (
            <div className="py-10 text-center">
              <Globe className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm font-medium text-foreground">No tenants yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Create your first tenant to get started.
              </p>
            </div>
          )}
          {!isPending && tenants.length > 0 && (
            <div className="space-y-2">
              {tenants.map((tenant) => {
                const s = statusFor(tenant.status)
                const StatusIcon = s.icon
                return (
                  <div
                    key={tenant.id}
                    className="flex items-center gap-4 p-3.5 rounded-xl border border-border/60 hover:border-border hover:bg-muted/20 transition-all"
                  >
                    {/* Status dot + name */}
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: s.bg }}
                    >
                      <StatusIcon className="w-4 h-4" style={{ color: s.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{tenant.name}</p>
                      <p className="text-xs text-muted-foreground font-mono truncate">
                        /{tenant.slug} · {tenant.status}
                      </p>
                    </div>

                    {/* Counts */}
                    <div className="hidden sm:flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <GitBranch className="w-3 h-3" />
                        {tenant._count.branches} branch{tenant._count.branches === 1 ? '' : 'es'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {tenant._count.memberships} staff
                      </span>
                    </div>

                    {/* Open link */}
                    <Link
                      to="/platform/tenants/$tenantSlug"
                      params={{ tenantSlug: tenant.slug }}
                      className="shrink-0 flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer"
                      style={{ color: '#2d8a9e' }}
                    >
                      Open <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <NewTenantDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreated={handleCreated}
      />
    </AppLayout>
  )
}

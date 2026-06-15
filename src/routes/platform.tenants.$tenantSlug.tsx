import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { GitBranch, Users } from 'lucide-react'

import AppLayout from '@/components/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { loadPlatformTenantOverview } from '#/platform/tenants/server/admin'

export const Route = createFileRoute('/platform/tenants/$tenantSlug')({
  loader: async ({ params }) => {
    try {
      return await loadPlatformTenantOverview({
        data: { tenantSlug: params.tenantSlug },
      })
    } catch (error) {
      if (error instanceof Error && error.message.includes('required')) {
        throw redirect({ to: '/login' })
      }
      throw error
    }
  },
  component: PlatformTenantDetailPage,
})

const STATUS_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  ACTIVE: 'default',
  SUSPENDED: 'secondary',
  ARCHIVED: 'outline',
}

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
}: Readonly<{
  label: string
  value: string | number
  sub: string
  icon: typeof GitBranch
}>) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-1">
          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
        </div>
        <p className="text-2xl font-bold text-foreground" style={{ fontFamily: 'Sora, sans-serif' }}>
          {value}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>
      </CardContent>
    </Card>
  )
}

function PlatformTenantDetailPage() {
  const { tenant, viewer } = Route.useLoaderData()

  return (
    <AppLayout
      title={tenant.name}
      subtitle={`Platform admin · reviewed by ${viewer.displayName}`}
    >
      {/* Action bar */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Badge variant={STATUS_VARIANT[tenant.status] ?? 'outline'}>
          {tenant.status}
        </Badge>
        <span className="font-mono text-xs text-muted-foreground">/{tenant.slug}</span>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/platform">Back to tenants</Link>
          </Button>
          <Button size="sm" style={{ background: '#2d8a9e', color: 'white' }} asChild>
            <Link to="/tenant/$tenantSlug" params={{ tenantSlug: tenant.slug }}>
              Open tenant admin
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI row */}
      <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Status" value={tenant.status} sub={`Slug /${tenant.slug}`} icon={GitBranch} />
        <StatCard label="Branches" value={tenant.branches.length} sub="Active locations" icon={GitBranch} />
        <StatCard label="Staff" value={tenant.memberships.length} sub="All membership records" icon={Users} />
        <StatCard label="Invitations" value={tenant.invitations.length} sub="Pending and historical" icon={Users} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
        {/* Tenant profile */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold" style={{ fontFamily: 'Sora, sans-serif' }}>
              Tenant Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Timezone</p>
              <p className="mt-1 text-sm font-semibold text-foreground">{tenant.timezone}</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Currency</p>
              <p className="mt-1 text-sm font-semibold text-foreground">{tenant.defaultCurrency}</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Verticals</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tenant.verticals.map((vertical) => (
                  <Badge key={vertical} variant="secondary" className="text-xs">
                    {vertical}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Branch footprint */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold" style={{ fontFamily: 'Sora, sans-serif' }}>
              Branch Footprint
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid gap-3 md:grid-cols-2">
              {tenant.branches.map((branch) => (
                <div key={branch.id} className="rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground truncate">{branch.name}</p>
                    <Badge variant={branch.isActive ? 'default' : 'secondary'} className="text-[10px] shrink-0">
                      {branch.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {branch.code} · {branch.city ?? 'No city set'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {branch.email ?? branch.phone ?? 'No contact details'}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        {/* Staff memberships */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold" style={{ fontFamily: 'Sora, sans-serif' }}>
              Staff Memberships
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {tenant.memberships.map((membership, index) => (
              <div key={membership.id}>
                {index > 0 ? <Separator className="mb-2" /> : null}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {membership.user.displayName}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{membership.user.email}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {membership.branch?.name ?? 'Tenant-wide'}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge variant="outline" className="text-[10px]">{membership.role.label}</Badge>
                    <Badge variant="secondary" className="text-[10px]">{membership.status}</Badge>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Invitations */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold" style={{ fontFamily: 'Sora, sans-serif' }}>
              Invitations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {tenant.invitations.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">No invitation records yet.</p>
            ) : (
              tenant.invitations.map((invitation, index) => (
                <div key={invitation.id}>
                  {index > 0 ? <Separator className="mb-2" /> : null}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{invitation.email}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {invitation.branch?.name ?? 'Tenant-wide invite'}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge variant="outline" className="text-[10px]">{invitation.role.label}</Badge>
                      <Badge variant="secondary" className="text-[10px]">{invitation.status}</Badge>
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}

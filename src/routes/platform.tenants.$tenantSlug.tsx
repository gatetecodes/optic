import { createFileRoute, Link, redirect } from '@tanstack/react-router'

import { loadPlatformTenantOverview } from '#/platform/tenants/server/admin'

export const Route = createFileRoute('/platform/tenants/$tenantSlug')({
  loader: async ({ params }) => {
    try {
      return await loadPlatformTenantOverview({
        data: {
          tenantSlug: params.tenantSlug,
        },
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

function PlatformTenantDetailPage() {
  const data = Route.useLoaderData()
  const { tenant, viewer } = data

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-950/8 bg-white/90 p-6 sm:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-700/70">Platform admin</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">{tenant.name}</h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-700">
              Platform-side tenant status, branch footprint, staff access summary, and invitation visibility without
              leaving the governance route tree.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/platform" className="action-link">
              Back to tenants
            </Link>
            <Link to="/tenant/$tenantSlug" params={{ tenantSlug: tenant.slug }} className="action-link">
              Open tenant admin
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-4">
        <div className="rounded-[1.6rem] border border-slate-950/8 bg-white/85 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Status</p>
          <p className="mt-3 text-2xl font-semibold text-slate-950">{tenant.status}</p>
          <p className="mt-2 text-sm text-slate-700">Slug /tenant/{tenant.slug}</p>
        </div>
        <div className="rounded-[1.6rem] border border-slate-950/8 bg-white/85 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Branches</p>
          <p className="mt-3 text-2xl font-semibold text-slate-950">{tenant.branches.length}</p>
          <p className="mt-2 text-sm text-slate-700">Active operating locations</p>
        </div>
        <div className="rounded-[1.6rem] border border-slate-950/8 bg-white/85 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Staff</p>
          <p className="mt-3 text-2xl font-semibold text-slate-950">{tenant.memberships.length}</p>
          <p className="mt-2 text-sm text-slate-700">Membership records across statuses</p>
        </div>
        <div className="rounded-[1.6rem] border border-slate-950/8 bg-white/85 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Invitations</p>
          <p className="mt-3 text-2xl font-semibold text-slate-950">{tenant.invitations.length}</p>
          <p className="mt-2 text-sm text-slate-700">Pending and historical invite records</p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-950">Tenant profile</p>
              <p className="mt-1 text-sm text-slate-600">{viewer.displayName} reviewing platform-governed metadata.</p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 text-sm text-slate-700">
            <div className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Timezone</p>
              <p className="mt-2 font-semibold text-slate-950">{tenant.timezone}</p>
            </div>
            <div className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Currency</p>
              <p className="mt-2 font-semibold text-slate-950">{tenant.defaultCurrency}</p>
            </div>
            <div className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Verticals</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {tenant.verticals.map((vertical) => (
                  <span key={vertical} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                    {vertical}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6">
          <p className="text-sm font-semibold text-slate-950">Branch footprint</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {tenant.branches.map((branch) => (
              <div key={branch.id} className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4">
                <p className="font-semibold text-slate-950">{branch.name}</p>
                <p className="mt-1 text-sm text-slate-600">
                  {branch.code} · {branch.city ?? 'No city set'} · {branch.isActive ? 'Active' : 'Inactive'}
                </p>
                <p className="mt-2 text-xs text-slate-500">{branch.email ?? branch.phone ?? 'No contact details recorded'}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6">
          <p className="text-sm font-semibold text-slate-950">Staff memberships</p>
          <div className="mt-4 space-y-3">
            {tenant.memberships.map((membership) => (
              <div key={membership.id} className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4">
                <p className="font-semibold text-slate-950">{membership.user.displayName}</p>
                <p className="mt-1 text-sm text-slate-600">
                  {membership.user.email} · {membership.role.label} · {membership.status}
                </p>
                <p className="mt-2 text-xs text-slate-500">{membership.branch?.name ?? 'Tenant-wide membership'}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6">
          <p className="text-sm font-semibold text-slate-950">Invitations</p>
          <div className="mt-4 space-y-3">
            {tenant.invitations.length === 0 ? (
              <div className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4 text-sm text-slate-600">
                No invitation records yet.
              </div>
            ) : (
              tenant.invitations.map((invitation) => (
                <div key={invitation.id} className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4">
                  <p className="font-semibold text-slate-950">{invitation.email}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    {invitation.role.label} · {invitation.status}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">{invitation.branch?.name ?? 'Tenant-wide invite'}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

import { createFileRoute, Link, redirect } from '@tanstack/react-router'

import { loadTenantAdminOverview } from '#/platform/tenants/server/admin'

export const Route = createFileRoute('/tenant/$tenantSlug')({
  loader: async ({ params, location }) => {
    try {
      return await loadTenantAdminOverview({
        data: {
          tenantSlug: params.tenantSlug,
          branchId: new URLSearchParams(location.searchStr).get('branch') ?? undefined,
        },
      })
    } catch (error) {
      if (error instanceof Error && error.message.includes('required')) {
        throw redirect({ to: '/login' })
      }

      throw error
    }
  },
  component: TenantAdminOverviewPage,
})

function TenantAdminOverviewPage() {
  const data = Route.useLoaderData()
  const { tenant, authorization, branch } = data

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-950/8 bg-white/90 p-6 sm:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-700/70">Tenant admin</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">{tenant.name}</h2>
            <p className="mt-3 text-sm leading-7 text-slate-700">
              Protected tenant workspace with server-authoritative permissions, invitation lifecycle, branch
              selection, and immutable audit hooks.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/tenant/$tenantSlug/branches" params={{ tenantSlug: tenant.slug }} className="action-link">
              Branches
            </Link>
            <Link to="/tenant/$tenantSlug/staff" params={{ tenantSlug: tenant.slug }} className="action-link">
              Staff
            </Link>
            <Link to="/sign-out" className="action-link">
              Sign out
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-3">
        <div className="rounded-[1.6rem] border border-slate-950/8 bg-white/85 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Tenant status</p>
          <p className="mt-3 text-2xl font-semibold text-slate-950">{tenant.status}</p>
          <p className="mt-2 text-sm text-slate-700">Timezone {tenant.timezone}</p>
        </div>
        <div className="rounded-[1.6rem] border border-slate-950/8 bg-white/85 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Active branch</p>
          <p className="mt-3 text-2xl font-semibold text-slate-950">{branch?.branchName ?? 'All branches'}</p>
          <p className="mt-2 text-sm text-slate-700">{branch?.branchCode ?? 'Tenant-wide access'}</p>
        </div>
        <div className="rounded-[1.6rem] border border-slate-950/8 bg-white/85 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Permission snapshot</p>
          <p className="mt-3 text-2xl font-semibold text-slate-950">{authorization.permissions.length}</p>
          <p className="mt-2 text-sm text-slate-700">Server-resolved permissions for this tenant request</p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6">
          <p className="text-sm font-semibold text-slate-950">Branch coverage</p>
          <div className="mt-4 space-y-3">
            {tenant.branches.map((tenantBranch) => (
              <div key={tenantBranch.id} className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4">
                <p className="font-semibold text-slate-950">{tenantBranch.name}</p>
                <p className="text-sm text-slate-600">
                  {tenantBranch.code} · {tenantBranch.city ?? 'No city set'}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6">
          <p className="text-sm font-semibold text-slate-950">Staff and invitations</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4">
              <p className="text-2xl font-semibold text-slate-950">{tenant.memberships.length}</p>
              <p className="mt-2 text-sm text-slate-700">Memberships across active, suspended, and deactivated access.</p>
            </div>
            <div className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4">
              <p className="text-2xl font-semibold text-slate-950">{tenant.invitations.length}</p>
              <p className="mt-2 text-sm text-slate-700">Invitations retained for acceptance, expiry, and audit review.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

import { useState, useTransition } from 'react'
import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'

import { createTenant, loadPlatformAdminOverview } from '#/platform/tenants/server/admin'
import { verticalModuleCatalog } from '#/shared/contracts/workflows'

export const Route = createFileRoute('/platform')({
  loader: async () => {
    try {
      return await loadPlatformAdminOverview()
    } catch (error) {
      if (error instanceof Error && error.message.includes('required')) {
        throw redirect({
          to: '/login',
        })
      }

      throw error
    }
  },
  component: PlatformAdminPage,
})

function PlatformAdminPage() {
  const router = useRouter()
  const data = Route.useLoaderData()
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Awaited<ReturnType<typeof createTenant>> | null>(null)
  const [isPending, startTransition] = useTransition()
  const [form, setForm] = useState({
    tenantName: '',
    tenantSlug: '',
    timezone: 'Africa/Kigali',
    currencyCode: 'RWF',
    ownerName: '',
    ownerEmail: '',
    verticals: ['optical'],
  })

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-950/8 bg-white/90 p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-700/70">Platform admin</p>
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-950">Tenant governance workspace</h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-700">
              Create tenants, issue owner invitations, and review tenant status from one protected surface.
            </p>
          </div>
          <Link to="/sign-out" className="action-link self-start">
            Sign out
          </Link>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6">
          <p className="text-sm font-semibold text-slate-950">Create tenant</p>
          <form
            className="mt-4 grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              setError(null)

              startTransition(() => {
                void createTenant({ data: form })
                  .then(async (payload) => {
                    setResult(payload)
                    await router.invalidate()
                  })
                  .catch((submissionError) => {
                    setError(submissionError instanceof Error ? submissionError.message : 'Unable to create tenant.')
                  })
              })
            }}
          >
            <label className="grid gap-2 text-sm text-slate-700">
              Tenant name
              <input
                className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
                value={form.tenantName}
                onChange={(event) => setForm((current) => ({ ...current, tenantName: event.target.value }))}
              />
            </label>

            <label className="grid gap-2 text-sm text-slate-700">
              Tenant slug
              <input
                className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
                value={form.tenantSlug}
                onChange={(event) => setForm((current) => ({ ...current, tenantSlug: event.target.value }))}
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2 text-sm text-slate-700">
                Currency
                <input
                  className="rounded-2xl border border-slate-300 bg-white px-4 py-3 uppercase outline-none transition focus:border-emerald-600"
                  value={form.currencyCode}
                  onChange={(event) => setForm((current) => ({ ...current, currencyCode: event.target.value }))}
                />
              </label>

              <label className="grid gap-2 text-sm text-slate-700">
                Timezone
                <input
                  className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
                  value={form.timezone}
                  onChange={(event) => setForm((current) => ({ ...current, timezone: event.target.value }))}
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2 text-sm text-slate-700">
                Owner name
                <input
                  className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
                  value={form.ownerName}
                  onChange={(event) => setForm((current) => ({ ...current, ownerName: event.target.value }))}
                />
              </label>

              <label className="grid gap-2 text-sm text-slate-700">
                Owner email
                <input
                  type="email"
                  className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
                  value={form.ownerEmail}
                  onChange={(event) => setForm((current) => ({ ...current, ownerEmail: event.target.value }))}
                />
              </label>
            </div>

            <fieldset className="grid gap-2 text-sm text-slate-700">
              <legend className="font-medium text-slate-950">Verticals</legend>
              <div className="flex flex-wrap gap-3">
                {verticalModuleCatalog.map((vertical) => {
                  const checked = form.verticals.includes(vertical)

                  return (
                    <label key={vertical} className="flex items-center gap-2 rounded-full border border-slate-300 px-3 py-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => {
                          setForm((current) => ({
                            ...current,
                            verticals: event.target.checked
                              ? [...current.verticals, vertical]
                              : current.verticals.filter((item) => item !== vertical),
                          }))
                        }}
                      />
                      <span>{vertical}</span>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            <button
              type="submit"
              className="action-link action-link-primary justify-center border-0 disabled:cursor-not-allowed disabled:opacity-70"
              disabled={isPending}
            >
              {isPending ? 'Creating tenant…' : 'Create tenant'}
            </button>
          </form>

          {error ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          ) : null}

          {result ? (
            <div className="mt-4 rounded-2xl border border-emerald-950/10 bg-emerald-50/80 p-4 text-sm text-slate-700">
              <p className="font-semibold text-slate-950">Owner invitation ready.</p>
              <p className="mt-2 break-all rounded-xl bg-white/80 px-3 py-2">{result.ownerInvitationLink}</p>
            </div>
          ) : null}
        </section>

        <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-950">Tenants</p>
              <p className="mt-1 text-sm text-slate-600">{data.tenants.length} tenant records</p>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
              {data.viewer.displayName}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {data.tenants.map((tenant) => (
              <div key={tenant.id} className="rounded-[1.4rem] border border-slate-950/8 bg-slate-50/80 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-950">{tenant.name}</p>
                    <p className="text-sm text-slate-600">
                      /platform/tenants/{tenant.slug} · {tenant.status}
                    </p>
                  </div>
                  <Link to="/platform/tenants/$tenantSlug" params={{ tenantSlug: tenant.slug }} className="action-link">
                    Open
                  </Link>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
                  <span className="rounded-full bg-white px-3 py-1">Branches {tenant._count.branches}</span>
                  <span className="rounded-full bg-white px-3 py-1">Staff {tenant._count.memberships}</span>
                  <span className="rounded-full bg-white px-3 py-1">Invites {tenant._count.invitations}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

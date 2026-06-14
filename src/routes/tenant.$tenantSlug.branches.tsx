import { useState, useTransition } from 'react'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'

import { createBranch, loadTenantAdminOverview, updateBranch } from '#/platform/tenants/server/admin'

export const Route = createFileRoute('/tenant/$tenantSlug/branches')({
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
  component: TenantBranchesPage,
})

function TenantBranchesPage() {
  const router = useRouter()
  const data = Route.useLoaderData()
  const { tenant } = data
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(tenant.branches[0]?.id ?? null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [createForm, setCreateForm] = useState({
    code: '',
    name: '',
    city: '',
    country: '',
    phone: '',
    email: '',
  })

  const selectedBranch = tenant.branches.find((branch) => branch.id === selectedBranchId) ?? null

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-950/8 bg-white/90 p-6 sm:p-8">
        <h2 className="text-3xl font-semibold tracking-tight text-slate-950">Branch administration</h2>
        <p className="mt-3 text-sm leading-7 text-slate-700">
          Create branches now and edit their operating profile without leaving the protected tenant route tree.
        </p>
      </section>

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6">
          <p className="text-sm font-semibold text-slate-950">Create branch</p>
          <form
            className="mt-4 grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              setError(null)

              startTransition(() => {
                void createBranch({
                  data: {
                    tenantSlug: tenant.slug,
                    ...createForm,
                  },
                })
                  .then(async () => {
                    await router.invalidate()
                    setCreateForm({
                      code: '',
                      name: '',
                      city: '',
                      country: '',
                      phone: '',
                      email: '',
                    })
                  })
                  .catch((submissionError) => {
                    setError(submissionError instanceof Error ? submissionError.message : 'Unable to create branch.')
                  })
              })
            }}
          >
            {Object.entries(createForm).map(([key, value]) => (
              <label key={key} className="grid gap-2 text-sm text-slate-700">
                {key}
                <input
                  className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
                  value={value}
                  onChange={(event) => {
                    setCreateForm((current) => ({
                      ...current,
                      [key]: event.target.value,
                    }))
                  }}
                />
              </label>
            ))}
            <button
              type="submit"
              className="action-link action-link-primary justify-center border-0 disabled:cursor-not-allowed disabled:opacity-70"
              disabled={isPending}
            >
              {isPending ? 'Saving…' : 'Create branch'}
            </button>
          </form>

          {error ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          ) : null}
        </section>

        <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6">
          <p className="text-sm font-semibold text-slate-950">Existing branches</p>
          <div className="mt-4 grid gap-4 lg:grid-cols-[0.55fr_0.45fr]">
            <div className="space-y-3">
              {tenant.branches.map((branch) => (
                <button
                  key={branch.id}
                  type="button"
                  className={`w-full rounded-[1.25rem] border px-4 py-3 text-left transition ${
                    selectedBranchId === branch.id
                      ? 'border-emerald-600 bg-emerald-50/80'
                      : 'border-slate-950/8 bg-slate-50/80'
                  }`}
                  onClick={() => setSelectedBranchId(branch.id)}
                >
                  <p className="font-semibold text-slate-950">{branch.name}</p>
                  <p className="text-sm text-slate-600">{branch.code}</p>
                </button>
              ))}
            </div>

            {selectedBranch ? (
              <BranchEditor
                branch={selectedBranch}
                tenantSlug={tenant.slug}
                onSaved={() => router.invalidate()}
              />
            ) : null}
          </div>
        </section>
      </div>
    </div>
  )
}

function BranchEditor({
  branch,
  tenantSlug,
  onSaved,
}: {
  branch: {
    id: string
    code: string
    name: string
    city: string | null
    country: string | null
    phone: string | null
    email: string | null
  }
  tenantSlug: string
  onSaved: () => Promise<unknown>
}) {
  const [form, setForm] = useState({
    code: branch.code,
    name: branch.name,
    city: branch.city ?? '',
    country: branch.country ?? '',
    phone: branch.phone ?? '',
    email: branch.email ?? '',
  })
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  return (
    <form
      className="grid gap-4 rounded-[1.5rem] border border-slate-950/8 bg-slate-50/80 p-4"
      onSubmit={(event) => {
        event.preventDefault()
        setError(null)

        startTransition(() => {
          void updateBranch({
            data: {
              tenantSlug,
              branchId: branch.id,
              ...form,
            },
          })
            .then(onSaved)
            .catch((submissionError) => {
              setError(submissionError instanceof Error ? submissionError.message : 'Unable to update branch.')
            })
        })
      }}
    >
      {Object.entries(form).map(([key, value]) => (
        <label key={key} className="grid gap-2 text-sm text-slate-700">
          {key}
          <input
            className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
            value={value}
            onChange={(event) => {
              setForm((current) => ({
                ...current,
                [key]: event.target.value,
              }))
            }}
          />
        </label>
      ))}
      <button
        type="submit"
        className="action-link action-link-primary justify-center border-0 disabled:cursor-not-allowed disabled:opacity-70"
        disabled={isPending}
      >
        {isPending ? 'Updating…' : 'Update branch'}
      </button>
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
    </form>
  )
}

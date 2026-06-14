import { useMemo, useState, useTransition } from 'react'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'

import {
  assignMembershipRole,
  inviteStaffMember,
  loadTenantAdminOverview,
  suspendMembership,
} from '#/platform/tenants/server/admin'

export const Route = createFileRoute('/tenant/$tenantSlug/staff')({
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
  component: TenantStaffPage,
})

function TenantStaffPage() {
  const router = useRouter()
  const data = Route.useLoaderData()
  const { tenant } = data
  const [error, setError] = useState<string | null>(null)
  const [inviteResult, setInviteResult] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [inviteForm, setInviteForm] = useState({
    email: '',
    invitedName: '',
    branchId: tenant.branches[0]?.id ?? '',
    roleId: tenant.roles[0]?.id ?? '',
  })

  const roleOptions = useMemo(
    () => tenant.roles.map((role) => ({ value: role.id, label: role.label })),
    [tenant.roles],
  )

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-950/8 bg-white/90 p-6 sm:p-8">
        <h2 className="text-3xl font-semibold tracking-tight text-slate-950">Staff administration</h2>
        <p className="mt-3 text-sm leading-7 text-slate-700">
          Invite staff with copy-link delivery, change roles, and suspend or deactivate access immediately.
        </p>
      </section>

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6">
          <p className="text-sm font-semibold text-slate-950">Invite staff member</p>
          <form
            className="mt-4 grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              setError(null)

              startTransition(() => {
                void inviteStaffMember({
                  data: {
                    tenantSlug: tenant.slug,
                    ...inviteForm,
                  },
                })
                  .then(async (payload) => {
                    setInviteResult(payload.inviteUrl)
                    await router.invalidate()
                  })
                  .catch((submissionError) => {
                    setError(submissionError instanceof Error ? submissionError.message : 'Unable to invite staff.')
                  })
              })
            }}
          >
            <label className="grid gap-2 text-sm text-slate-700">
              Email
              <input
                type="email"
                className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
                value={inviteForm.email}
                onChange={(event) => setInviteForm((current) => ({ ...current, email: event.target.value }))}
              />
            </label>

            <label className="grid gap-2 text-sm text-slate-700">
              Display name
              <input
                className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
                value={inviteForm.invitedName}
                onChange={(event) => setInviteForm((current) => ({ ...current, invitedName: event.target.value }))}
              />
            </label>

            <label className="grid gap-2 text-sm text-slate-700">
              Branch
              <select
                className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
                value={inviteForm.branchId}
                onChange={(event) => setInviteForm((current) => ({ ...current, branchId: event.target.value }))}
              >
                {tenant.branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-2 text-sm text-slate-700">
              Role
              <select
                className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
                value={inviteForm.roleId}
                onChange={(event) => setInviteForm((current) => ({ ...current, roleId: event.target.value }))}
              >
                {roleOptions.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="submit"
              className="action-link action-link-primary justify-center border-0 disabled:cursor-not-allowed disabled:opacity-70"
              disabled={isPending}
            >
              {isPending ? 'Creating invite…' : 'Create invite'}
            </button>
          </form>

          {error ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          ) : null}

          {inviteResult ? (
            <div className="mt-4 rounded-2xl border border-emerald-950/10 bg-emerald-50/80 p-4 text-sm text-slate-700">
              <p className="font-semibold text-slate-950">Invite link</p>
              <p className="mt-2 break-all rounded-xl bg-white/80 px-3 py-2">{inviteResult}</p>
            </div>
          ) : null}
        </section>

        <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6">
          <p className="text-sm font-semibold text-slate-950">Memberships</p>
          <div className="mt-4 space-y-4">
            {tenant.memberships.map((membership) => (
              <div key={membership.id} className="rounded-[1.35rem] border border-slate-950/8 bg-slate-50/80 p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="font-semibold text-slate-950">{membership.user.displayName}</p>
                    <p className="text-sm text-slate-600">
                      {membership.user.email} · {membership.status} · {membership.role.label}
                    </p>
                    <p className="text-sm text-slate-600">{membership.branch?.name ?? 'Tenant-wide membership'}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <RoleChanger
                      membershipId={membership.id}
                      tenantSlug={tenant.slug}
                      currentRoleId={membership.role.id}
                      roles={roleOptions}
                      onDone={() => router.invalidate()}
                    />
                    <StatusButton
                      membershipId={membership.id}
                      tenantSlug={tenant.slug}
                      label="Suspend"
                      nextStatus="SUSPENDED"
                      onDone={() => router.invalidate()}
                    />
                    <StatusButton
                      membershipId={membership.id}
                      tenantSlug={tenant.slug}
                      label="Deactivate"
                      nextStatus="DEACTIVATED"
                      onDone={() => router.invalidate()}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-6 text-sm font-semibold text-slate-950">Pending and historical invites</p>
          <div className="mt-3 space-y-3">
            {tenant.invitations.map((invitation) => (
              <div key={invitation.id} className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/80 p-4">
                <p className="font-semibold text-slate-950">{invitation.email}</p>
                <p className="text-sm text-slate-600">
                  {invitation.status} · {invitation.role.label} · {invitation.branch?.name ?? 'Tenant-wide'}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

function RoleChanger({
  membershipId,
  tenantSlug,
  currentRoleId,
  roles,
  onDone,
}: {
  membershipId: string
  tenantSlug: string
  currentRoleId: string
  roles: Array<{ value: string; label: string }>
  onDone: () => Promise<unknown>
}) {
  const [roleId, setRoleId] = useState(currentRoleId)
  const [isPending, startTransition] = useTransition()

  return (
    <div className="flex items-center gap-2">
      <select
        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        value={roleId}
        onChange={(event) => setRoleId(event.target.value)}
      >
        {roles.map((role) => (
          <option key={role.value} value={role.value}>
            {role.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="action-link border-0"
        disabled={isPending}
        onClick={() => {
          startTransition(() => {
            void assignMembershipRole({
              data: {
                tenantSlug,
                membershipId,
                roleId,
              },
            }).then(onDone)
          })
        }}
      >
        Save role
      </button>
    </div>
  )
}

function StatusButton({
  membershipId,
  tenantSlug,
  nextStatus,
  label,
  onDone,
}: {
  membershipId: string
  tenantSlug: string
  nextStatus: 'SUSPENDED' | 'DEACTIVATED'
  label: string
  onDone: () => Promise<unknown>
}) {
  const [isPending, startTransition] = useTransition()

  return (
    <button
      type="button"
      className="action-link border-0"
      disabled={isPending}
      onClick={() => {
        startTransition(() => {
          void suspendMembership({
            data: {
              tenantSlug,
              membershipId,
              nextStatus,
            },
          }).then(onDone)
        })
      }}
    >
      {label}
    </button>
  )
}

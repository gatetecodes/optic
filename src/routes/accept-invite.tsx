import { useState, useTransition } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { z } from 'zod'

import { acceptStaffInvitation } from '#/platform/tenants/server/admin'

export const Route = createFileRoute('/accept-invite')({
  validateSearch: z.object({
    token: z.string().optional(),
  }),
  component: AcceptInvitePage,
})

function AcceptInvitePage() {
  const search = Route.useSearch()
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <section className="rounded-[2rem] border border-slate-950/8 bg-white/90 p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-700/70">Invitation</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Accept your staff invitation</h2>
        <p className="mt-3 text-sm leading-7 text-slate-700">
          Create your password once, activate the membership, and the app will sign you in immediately.
        </p>
      </section>

      <form
        className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault()
          setError(null)

          if (!search.token) {
            setError('An invitation token is required.')
            return
          }

          startTransition(() => {
            void acceptStaffInvitation({
              data: {
                token: search.token,
                name,
                password,
              },
            })
              .then((result) => {
                window.location.assign(result.redirectTo)
              })
              .catch((submissionError) => {
                setError(submissionError instanceof Error ? submissionError.message : 'Unable to accept the invitation.')
              })
          })
        }}
      >
        <div className="grid gap-4">
          <label className="grid gap-2 text-sm text-slate-700">
            Full name
            <input
              className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>

          <label className="grid gap-2 text-sm text-slate-700">
            Password
            <input
              type="password"
              className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
        </div>

        <button
          type="submit"
          className="mt-4 action-link action-link-primary justify-center border-0 disabled:cursor-not-allowed disabled:opacity-70"
          disabled={isPending || !search.token}
        >
          {isPending ? 'Activating access…' : 'Accept invitation'}
        </button>

        {error ? (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        ) : null}

        <div className="mt-4 text-sm">
          <Link to="/login" className="text-emerald-700 underline underline-offset-4">
            Back to sign in
          </Link>
        </div>
      </form>
    </div>
  )
}

import { useState, useTransition } from 'react'
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { z } from 'zod'

import { completePasswordReset } from '#/platform/auth/server/auth-actions'

export const Route = createFileRoute('/reset-password')({
  validateSearch: z.object({
    token: z.string().optional(),
  }),
  component: ResetPasswordPage,
})

function ResetPasswordPage() {
  const router = useRouter()
  const search = Route.useSearch()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <section className="rounded-[2rem] border border-slate-950/8 bg-white/90 p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-700/70">Credential recovery</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Set a new password</h2>
        <p className="mt-3 text-sm leading-7 text-slate-700">
          Reset links are short-lived and single-purpose. Complete the update here, then sign back in normally.
        </p>
      </section>

      <form
        className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault()
          setError(null)

          if (!search.token) {
            setError('A reset token is required.')
            return
          }

          startTransition(() => {
            void completePasswordReset({
              data: {
                token: search.token,
                newPassword: password,
              },
            })
              .then(() => router.navigate({ to: '/login' }))
              .catch((submissionError) => {
                setError(submissionError instanceof Error ? submissionError.message : 'Unable to reset your password.')
              })
          })
        }}
      >
        <label className="grid gap-2 text-sm text-slate-700">
          New password
          <input
            type="password"
            className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        <button
          type="submit"
          className="mt-4 action-link action-link-primary justify-center border-0 disabled:cursor-not-allowed disabled:opacity-70"
          disabled={isPending || !search.token}
        >
          {isPending ? 'Updating password…' : 'Update password'}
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

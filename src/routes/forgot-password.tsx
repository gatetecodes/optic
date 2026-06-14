import { useState, useTransition } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'

import { requestPasswordReset } from '#/platform/auth/server/auth-actions'

export const Route = createFileRoute('/forgot-password')({
  component: ForgotPasswordPage,
})

function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Awaited<ReturnType<typeof requestPasswordReset>> | null>(null)
  const [isPending, startTransition] = useTransition()

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <section className="rounded-[2rem] border border-slate-950/8 bg-white/90 p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-700/70">Manual reset flow</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Request a password reset</h2>
        <p className="mt-3 text-sm leading-7 text-slate-700">
          Phase 0 uses copy-link delivery instead of outbound email. If the address exists, a reset link will be
          generated for manual distribution.
        </p>
      </section>

      <form
        className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault()
          setError(null)

          startTransition(() => {
            void requestPasswordReset({
              data: { email },
            })
              .then(setResult)
              .catch((submissionError) => {
                setError(submissionError instanceof Error ? submissionError.message : 'Unable to create a reset link.')
              })
          })
        }}
      >
        <label className="grid gap-2 text-sm text-slate-700">
          Email
          <input
            type="email"
            className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-600"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        <button
          type="submit"
          className="mt-4 action-link action-link-primary justify-center border-0 disabled:cursor-not-allowed disabled:opacity-70"
          disabled={isPending}
        >
          {isPending ? 'Generating link…' : 'Generate reset link'}
        </button>

        {error ? (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        ) : null}

        {result ? (
          <div className="mt-4 rounded-2xl border border-emerald-950/10 bg-emerald-50/80 p-4 text-sm text-slate-700">
            <p className="font-semibold text-slate-950">Reset request recorded.</p>
            <p className="mt-2">Share this link manually with the user if one was generated.</p>
            <p className="mt-3 break-all rounded-xl bg-white/80 px-3 py-2">
              {result.resetUrl ?? 'No matching account was found, so no link was created.'}
            </p>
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

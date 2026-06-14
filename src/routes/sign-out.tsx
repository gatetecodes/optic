import { useEffect } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'

import { signOutUser } from '#/platform/auth/server/auth-actions'

export const Route = createFileRoute('/sign-out')({
  component: SignOutPage,
})

function SignOutPage() {
  const router = useRouter()

  useEffect(() => {
    void signOutUser()
      .catch(() => null)
      .finally(() => {
        void router.navigate({ to: '/login' })
      })
  }, [router])

  return (
    <div className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-8 text-sm text-slate-700">
      Signing you out…
    </div>
  )
}

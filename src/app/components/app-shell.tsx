import type { ReactNode } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'

import { appNavigation } from '#/app/navigation'

interface AppShellProps {
  children: ReactNode
}

export function AppShell({ children }: AppShellProps) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-4 py-4 sm:px-6 lg:flex-row lg:gap-6 lg:px-8 lg:py-6">
      <aside className="glass-panel mb-4 shrink-0 rounded-[2rem] p-5 lg:sticky lg:top-6 lg:mb-0 lg:w-[290px] lg:self-start lg:p-6">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-700/70">
            Optical SaaS
          </p>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
            Optic Platform Scaffold
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-700">
            Multi-tenant retail operations foundation on TanStack Start with Prisma and PostgreSQL.
          </p>
        </div>

        <nav className="space-y-2">
          {appNavigation.map((item) => {
            const isActive = pathname === item.to

            return (
              <Link
                key={item.to}
                to={item.to}
                className={`nav-link ${isActive ? 'nav-link-active' : ''}`}
              >
                <span>{item.label}</span>
                <span className="text-xs text-slate-500">{item.to}</span>
              </Link>
            )
          })}
        </nav>

        <div className="mt-8 rounded-[1.5rem] border border-emerald-950/10 bg-white/75 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
            Deployment shape
          </p>
          <p className="mt-3 text-sm leading-6 text-slate-700">
            Web app and worker processes over a shared PostgreSQL database, with Redis, an R2 Worker storage edge,
            and auditable domain services.
          </p>
        </div>
      </aside>

      <main className="glass-panel min-w-0 flex-1 rounded-[2rem] p-5 sm:p-6 lg:p-8">{children}</main>
    </div>
  )
}

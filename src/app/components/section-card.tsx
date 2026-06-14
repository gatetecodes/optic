import type { ReactNode } from 'react'

interface SectionCardProps {
  eyebrow?: string
  title: string
  children: ReactNode
}

export function SectionCard({ eyebrow, title, children }: SectionCardProps) {
  return (
    <section className="rounded-[1.75rem] border border-slate-950/8 bg-white/80 p-5 shadow-[0_18px_60px_rgba(16,36,24,0.08)] backdrop-blur sm:p-6">
      {eyebrow ? (
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-emerald-700/70">{eyebrow}</p>
      ) : null}
      <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-950">{title}</h2>
      <div className="mt-4 text-sm leading-7 text-slate-700">{children}</div>
    </section>
  )
}

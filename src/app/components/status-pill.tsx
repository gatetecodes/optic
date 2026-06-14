interface StatusPillProps {
  tone: 'ready' | 'scaffolded' | 'planned'
  label: string
}

const toneClasses: Record<StatusPillProps['tone'], string> = {
  ready: 'bg-emerald-100 text-emerald-800',
  scaffolded: 'bg-amber-100 text-amber-800',
  planned: 'bg-slate-200 text-slate-700',
}

export function StatusPill({ tone, label }: StatusPillProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${toneClasses[tone]}`}
    >
      {label}
    </span>
  )
}

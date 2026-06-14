import { createFileRoute } from '@tanstack/react-router'

import { SectionCard } from '#/app/components/section-card'
import {
  reportingSlices,
  riskRegister,
} from '#/app/fixtures/platform-summary'

export const Route = createFileRoute('/reports')({
  component: ReportsPage,
})

function ReportsPage() {
  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-700/70">Reporting</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
          Reporting, exports, and audit-focused visibility
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-700">
          The scaffold separates operational dashboards, management reports, and future async exports so that
          heavy queries can move into background jobs without breaking branch workflows.
        </p>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <SectionCard eyebrow="Dashboards" title="MVP reporting slices">
          <div className="space-y-3">
            {reportingSlices.map((slice) => (
              <div key={slice} className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4 text-sm leading-6 text-slate-700">
                {slice}
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard eyebrow="Quality" title="Operational risks to keep visible">
          <div className="space-y-3">
            {riskRegister.map((risk) => (
              <div key={risk.title} className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4">
                <p className="text-sm font-semibold text-slate-950">{risk.title}</p>
                <p className="mt-2 text-sm leading-6 text-slate-700">{risk.mitigation}</p>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    </div>
  )
}

import { createFileRoute } from '@tanstack/react-router'

import { SectionCard } from '#/app/components/section-card'
import { opticalFlow } from '#/app/fixtures/platform-summary'

export const Route = createFileRoute('/optical')({
  component: OpticalPage,
})

function OpticalPage() {
  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-700/70">Vertical module</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Optical workflow scaffold</h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-700">
          The vertical layer extends the shared commerce platform with prescription versioning, measurements,
          configurable frame and lens bundles, lab work orders, and after-sales service events.
        </p>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <SectionCard eyebrow="Journey" title="Patient-to-order flow">
          <ol className="space-y-3">
            {opticalFlow.map((step, index) => (
              <li key={step} className="flex gap-4 rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-sm font-semibold text-white">
                  {index + 1}
                </span>
                <span className="pt-1 text-sm leading-6 text-slate-700">{step}</span>
              </li>
            ))}
          </ol>
        </SectionCard>

        <SectionCard eyebrow="Data shape" title="Core optical entities already modeled in Prisma">
          <ul className="space-y-3">
            {[
              'OpticalPrescription with version history and optional scanned attachments',
              'OpticalMeasurement for PD and configurable fitting metadata',
              'OpticalOrderConfiguration for frame and lens bundles',
              'LabWorkOrder with in-house or outsourced fulfillment states',
              'ServiceEvent for repairs, adjustments, remakes, and warranties',
            ].map((item) => (
              <li key={item} className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4 text-sm leading-6 text-slate-700">
                {item}
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </div>
  )
}

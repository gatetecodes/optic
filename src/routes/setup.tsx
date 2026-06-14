import { createFileRoute } from '@tanstack/react-router'

import { SectionCard } from '#/app/components/section-card'
import { environmentChecklist } from '#/app/fixtures/platform-summary'

export const Route = createFileRoute('/setup')({
  component: SetupPage,
})

function SetupPage() {
  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-950/8 bg-white/85 p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-700/70">Phase 0 readiness</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Bootstrap checklist</h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-700">
          The old planner stub has been replaced by real platform and tenant mutations. The remaining manual setup
          step is bootstrapping the first platform admin and, optionally, the sample tenant owner through Prisma
          seed using environment variables.
        </p>
        <pre className="mt-4 overflow-x-auto rounded-[1.5rem] border border-slate-950/8 bg-slate-950 px-4 py-4 text-sm text-slate-50">
          <code>{`PLATFORM_ADMIN_EMAIL=admin@example.com
PLATFORM_ADMIN_NAME="Platform Admin"
PLATFORM_ADMIN_PASSWORD="ChangeMe123!"

SEEDED_TENANT_OWNER_EMAIL=owner@luma-optical.test
SEEDED_TENANT_OWNER_NAME="Luma Owner"
SEEDED_TENANT_OWNER_PASSWORD="ChangeMe123!"`}</code>
        </pre>
        <pre className="mt-4 overflow-x-auto rounded-[1.5rem] border border-slate-950/8 bg-slate-950 px-4 py-4 text-sm text-slate-50">
          <code>pnpm db:seed</code>
        </pre>
      </section>

      <SectionCard eyebrow="Config" title="Environment checklist">
        <div className="space-y-3">
          {environmentChecklist.map((item) => (
            <div key={item.name} className="rounded-[1.25rem] border border-slate-950/8 bg-slate-50/90 p-4">
              <p className="text-sm font-semibold text-slate-950">{item.name}</p>
              <p className="mt-2 text-sm leading-6 text-slate-700">{item.purpose}</p>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  )
}

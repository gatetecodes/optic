import { Plus, Ruler } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/features/customers/utils'
import type { MeasurementSummaryRow } from '#/platform/customers/server/list-customers'

function labelForType(type: string) {
  switch (type) {
    case 'PD':
      return 'PD'
    case 'MONO_PD':
      return 'Mono PD'
    case 'SEG_HEIGHT':
      return 'Seg Height'
    case 'FITTING_HEIGHT':
      return 'Fitting Height'
    case 'FRAME_FIT':
      return 'Frame Fit'
    default:
      return type
  }
}

export function MeasurementCard({
  measurements,
  onRecord,
}: {
  measurements: MeasurementSummaryRow[]
  onRecord: () => void
}) {
  return (
    <Card className="shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle className="text-sm font-semibold" style={{ fontFamily: 'Sora, sans-serif' }}>
              Measurements
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">Latest fitting and optical measurements</p>
          </div>
          <Button size="sm" className="h-7 text-xs" onClick={onRecord} style={{ background: '#2d8a9e', color: 'white' }}>
            <Plus className="mr-1 h-3 w-3" /> Record
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {measurements.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
            <Ruler className="mx-auto mb-2 h-4 w-4 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">No measurements recorded yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {measurements.slice(0, 4).map((measurement) => (
              <div key={measurement.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-foreground">{labelForType(measurement.measurementType)}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {formatDate(measurement.capturedAt)}
                      {measurement.capturedBy ? ` by ${measurement.capturedBy}` : ''}
                    </p>
                  </div>
                  <Badge className="border-0 text-[10px]" style={{ background: 'rgba(45,138,158,0.12)', color: '#1a4a6e' }}>
                    {Object.keys(measurement.values).length} values
                  </Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {Object.entries(measurement.values).map(([key, value]) => (
                    <span
                      key={key}
                      className="inline-flex items-center rounded-lg px-2 py-1 text-[11px] font-medium"
                      style={{ background: '#f8fafc', color: '#334155' }}
                    >
                      {key.replace(/_/g, ' ')}: {value}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

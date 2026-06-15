import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { recordMeasurement } from '#/verticals/optical/measurements/server/measurement-mutations'

const TYPE_FIELDS: Record<string, Array<{ key: string; label: string; placeholder: string }>> = {
  PD: [{ key: 'pd', label: 'PD', placeholder: 'e.g. 62' }],
  MONO_PD: [
    { key: 'right', label: 'Right PD', placeholder: 'e.g. 31' },
    { key: 'left', label: 'Left PD', placeholder: 'e.g. 31' },
  ],
  SEG_HEIGHT: [
    { key: 'right', label: 'Right Height', placeholder: 'e.g. 18' },
    { key: 'left', label: 'Left Height', placeholder: 'e.g. 18' },
  ],
  FITTING_HEIGHT: [
    { key: 'right', label: 'Right Height', placeholder: 'e.g. 20' },
    { key: 'left', label: 'Left Height', placeholder: 'e.g. 20' },
  ],
  FRAME_FIT: [
    { key: 'bridge', label: 'Bridge', placeholder: 'e.g. 18' },
    { key: 'eyeSize', label: 'Eye Size', placeholder: 'e.g. 52' },
    { key: 'temple', label: 'Temple', placeholder: 'e.g. 140' },
  ],
}

const DEFAULT_TYPE = 'PD'

export function RecordMeasurementModal({
  customerId,
  open,
  onClose,
}: {
  customerId: string | undefined
  open: boolean
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [measurementType, setMeasurementType] = useState(DEFAULT_TYPE)
  const [values, setValues] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fields = useMemo(() => TYPE_FIELDS[measurementType] ?? TYPE_FIELDS[DEFAULT_TYPE], [measurementType])

  const handleClose = () => {
    setMeasurementType(DEFAULT_TYPE)
    setValues({})
    setError(null)
    onClose()
  }

  const handleSave = async () => {
    if (!customerId) return

    setSaving(true)
    setError(null)

    try {
      await recordMeasurement({
        data: {
          customerId,
          measurementType: measurementType as 'PD' | 'MONO_PD' | 'SEG_HEIGHT' | 'FITTING_HEIGHT' | 'FRAME_FIT',
          values,
        },
      })

      await queryClient.invalidateQueries({ queryKey: ['customer', customerId] })
      handleClose()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save measurement.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'Sora, sans-serif' }}>Record Measurement</DialogTitle>
          <p className="text-xs text-muted-foreground">Capture fitting details for this patient.</p>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Measurement Type</Label>
            <Select value={measurementType} onValueChange={(value) => {
              setMeasurementType(value)
              setValues({})
            }}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="PD" className="text-sm">PD</SelectItem>
                <SelectItem value="MONO_PD" className="text-sm">Mono PD</SelectItem>
                <SelectItem value="SEG_HEIGHT" className="text-sm">Segment Height</SelectItem>
                <SelectItem value="FITTING_HEIGHT" className="text-sm">Fitting Height</SelectItem>
                <SelectItem value="FRAME_FIT" className="text-sm">Frame Fit</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {fields.map((field) => (
              <div key={field.key} className="space-y-1">
                <Label className="text-xs font-semibold">{field.label}</Label>
                <Input
                  placeholder={field.placeholder}
                  className="h-9 text-sm"
                  value={values[field.key] ?? ''}
                  onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                />
              </div>
            ))}
          </div>

          {error ? <p className="text-xs text-red-600">{error}</p> : null}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={handleClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving} style={{ background: '#2d8a9e', color: 'white' }}>
            {saving ? <><Loader2 className="mr-1 h-3 w-3 animate-spin" /> Saving...</> : <><Plus className="mr-1 h-3 w-3" /> Save Measurement</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

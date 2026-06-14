import { Search, Plus, Users } from 'lucide-react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

import type { Patient } from '@/features/customers/types'
import { getTierColor } from '@/features/customers/utils'
import { cn } from '@/lib/utils'

export function PatientListPane({
  customerTotal,
  hasNextPage,
  isFetchingNextPage,
  isPending,
  loadMoreRef,
  onCreatePatient,
  onSearchChange,
  onSelectPatient,
  patients,
  search,
  selectedPatientId,
}: {
  customerTotal: number
  hasNextPage?: boolean
  isFetchingNextPage: boolean
  isPending: boolean
  loadMoreRef: React.RefObject<HTMLDivElement | null>
  onCreatePatient: () => void
  onSearchChange: (value: string) => void
  onSelectPatient: (patientId: string) => void
  patients: Patient[]
  search: string
  selectedPatientId?: string
}) {
  return (
    <div className="w-full xl:w-72 flex-shrink-0">
      <Card className="shadow-sm h-full">
        <CardHeader className="pb-3 p-3">
          <div className="flex items-center justify-between mb-3">
            <CardTitle
              className="text-sm font-semibold"
              style={{ fontFamily: 'Sora, sans-serif' }}
            >
              All Patients
            </CardTitle>
            <Button
              size="sm"
              className="h-7 text-xs"
              style={{ background: '#2d8a9e', color: 'white' }}
              onClick={onCreatePatient}
            >
              <Plus className="w-3 h-3 mr-1" /> New
            </Button>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search patient..."
              className="pl-8 h-8 text-xs"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </div>

        </CardHeader>
        <CardContent className="pt-0 px-2 space-y-1 max-h-[70vh] overflow-y-auto">
          {isPending ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading patients…
            </p>
          ) : patients.length === 0 ? (
            <div className="py-10 flex flex-col items-center text-center">
              <Users className="w-8 h-8 text-muted-foreground/50 mb-2" />
              <p className="text-sm font-medium text-foreground">
                {customerTotal === 0 ? 'No patients yet' : 'No matches'}
              </p>
              <p className="text-xs text-muted-foreground">
                {customerTotal === 0
                  ? 'Add your first patient to get started.'
                  : 'Try a different search.'}
              </p>
            </div>
          ) : (
            patients.map((patient) => {
              const patientTier = getTierColor(patient.tier)
              const active = selectedPatientId === patient.id

              return (
                <button
                  key={patient.id}
                  onClick={() => onSelectPatient(patient.id)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-left',
                    active ? 'shadow-sm' : 'hover:bg-muted',
                  )}
                  style={
                    active
                      ? {
                          background: 'rgba(45,138,158,0.08)',
                          border: '1.5px solid rgba(45,138,158,0.3)',
                        }
                      : {}
                  }
                >
                  <Avatar className="w-8 h-8 flex-shrink-0">
                    <AvatarImage src={patient.avatar} />
                    <AvatarFallback
                      style={{ background: '#1a4a6e', color: 'white' }}
                      className="text-xs"
                    >
                      {patient.initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {patient.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {patient.code} · {patient.district}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{
                        background: patientTier.bg,
                        color: patientTier.text,
                      }}
                    >
                      {patient.tier}
                    </span>
                  </div>
                </button>
              )
            })
          )}
          {!isPending && patients.length > 0 ? (
            <div
              ref={loadMoreRef}
              className="py-3 text-center text-xs text-muted-foreground"
            >
              {isFetchingNextPage
                ? 'Loading more patients…'
                : hasNextPage
                  ? 'Scroll to load more'
                  : `Showing all ${customerTotal} patients`}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}

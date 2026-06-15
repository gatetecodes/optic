import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getRouteApi, useNavigate } from '@tanstack/react-router'

import AppLayout from '@/components/AppLayout'
import { AddNoteModal } from '@/features/customers/components/add-note-modal'
import { EditPatientModal } from '@/features/customers/components/edit-patient-modal'
import { NewPatientModal } from '@/features/customers/components/new-patient-modal'
import { PatientDetailPane } from '@/features/customers/components/patient-detail-pane'
import { PatientEmptyState } from '@/features/customers/components/patient-empty-state'
import { PatientListPane } from '@/features/customers/components/patient-list-pane'
import { RecordMeasurementModal } from '@/features/customers/components/record-measurement-modal'
import { ViewOrdersModal } from '@/features/customers/components/view-orders-modal'
import { usePatientList } from '@/features/customers/hooks/use-patient-list'
import { EMPTY_RX } from '@/features/customers/types'
import { getCustomerDetail } from '#/platform/customers/server/list-customers'
import {
  attachPrescriptionDocument,
  createPrescription,
} from '#/verticals/optical/prescriptions/server/prescription-mutations'

const customersRouteApi = getRouteApi('/customers')

export default function Customers() {
  const navigate = useNavigate({ from: '/customers' })
  const query = customersRouteApi.useSearch()
  const queryClient = useQueryClient()
  const [editingRx, setEditingRx] = useState(false)
  const [rx, setRx] = useState(EMPTY_RX)
  const [measurementModalOpen, setMeasurementModalOpen] = useState(false)
  const [savingPrescription, setSavingPrescription] = useState(false)
  const [uploadingPrescriptionScan, setUploadingPrescriptionScan] = useState(false)
  const [prescriptionError, setPrescriptionError] = useState<string | null>(null)

  const [newPatientOpen, setNewPatientOpen] = useState(false)
  const [editPatientOpen, setEditPatientOpen] = useState(false)
  const [addNoteOpen, setAddNoteOpen] = useState(false)
  const [viewOrdersOpen, setViewOrdersOpen] = useState(false)

  const {
    customerTotal,
    hasNextPage,
    isFetchingNextPage,
    isPending,
    loadMoreRef,
    patients,
  } = usePatientList(query)

  const selectedPatient =
    patients.find((patient) => patient.id === query.selectedId) ??
    patients.at(0)

  const { data: detail } = useQuery({
    queryKey: ['customer', selectedPatient?.id ?? null],
    queryFn: () => getCustomerDetail({ data: { customerId: selectedPatient!.id } }),
    enabled: !!selectedPatient,
  })

  const prescriptions = detail?.prescriptions ?? []
  const measurements = detail?.measurements ?? []
  const customerOrders = detail?.orders ?? []
  const customerNotes = detail?.notes ?? []

  useEffect(() => {
    const active = prescriptions.at(0)
    setRx(
      active
        ? {
            od_sph: active.od_sph,
            od_cyl: active.od_cyl,
            od_axis: active.od_axis,
            od_add: active.od_add,
            os_sph: active.os_sph,
            os_cyl: active.os_cyl,
            os_axis: active.os_axis,
            os_add: active.os_add,
            pd: active.pd,
          }
        : EMPTY_RX,
    )
  }, [prescriptions])

  const refreshSelectedPatient = async () => {
    if (!selectedPatient) return

    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['customer', selectedPatient.id],
      }),
      queryClient.invalidateQueries({ queryKey: ['customers'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard-data'] }),
    ])
  }

  const handleSavePrescription = async () => {
    if (!selectedPatient) return

    setSavingPrescription(true)
    setPrescriptionError(null)

    try {
      await createPrescription({
        data: {
          customerId: selectedPatient.id,
          effectiveDate: new Date().toISOString(),
          sourceType: 'INTERNAL',
          leftEye: {
            sph: rx.os_sph,
            cyl: rx.os_cyl,
            axis: rx.os_axis,
            add: rx.os_add,
            pd: rx.pd,
          },
          rightEye: {
            sph: rx.od_sph,
            cyl: rx.od_cyl,
            axis: rx.od_axis,
            add: rx.od_add,
            pd: rx.pd,
          },
        },
      })

      await refreshSelectedPatient()
      setEditingRx(false)
    } catch (error) {
      setPrescriptionError(error instanceof Error ? error.message : 'Could not save prescription.')
    } finally {
      setSavingPrescription(false)
    }
  }

  const handleAttachPrescriptionScan = async (payload: { fileName: string; mimeType: string; dataUrl: string }) => {
    if (!selectedPatient) return

    const activePrescription = prescriptions.at(0)
    if (!activePrescription) {
      setPrescriptionError('Save the prescription first before attaching a scan.')
      return
    }

    setUploadingPrescriptionScan(true)
    setPrescriptionError(null)

    try {
      await attachPrescriptionDocument({
        data: {
          prescriptionId: activePrescription.id,
          fileName: payload.fileName,
          mimeType: payload.mimeType,
          imageDataUrl: payload.dataUrl,
        },
      })

      await refreshSelectedPatient()
    } catch (error) {
      setPrescriptionError(error instanceof Error ? error.message : 'Could not upload prescription scan.')
    } finally {
      setUploadingPrescriptionScan(false)
    }
  }

  return (
    <AppLayout
      title="Patients & Customers"
      subtitle="Manage patient records and eyewear prescriptions"
    >
      <div className="flex flex-col xl:flex-row gap-4 h-full">
        <PatientListPane
          customerTotal={customerTotal}
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          isPending={isPending}
          loadMoreRef={loadMoreRef}
          onCreatePatient={() => setNewPatientOpen(true)}
          onSearchChange={(search) => {
             navigate({
              search: (previous) => ({
                ...previous,
                search,
                page: 1,
              }),
            })
          }}
          onSelectPatient={(patientId) => {
             navigate({
              search: (previous) => ({
                ...previous,
                selectedId: patientId,
              }),
            })
          }}
          patients={patients}
          search={query.search}
          selectedPatientId={selectedPatient?.id}
        />

        <div className="flex-1 min-w-0 space-y-4">
          {prescriptionError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {prescriptionError}
            </div>
          ) : null}
          {selectedPatient ? (
            <PatientDetailPane
              editingRx={editingRx}
              isSavingPrescription={savingPrescription}
              isUploadingPrescriptionScan={uploadingPrescriptionScan}
              measurements={measurements}
              notes={customerNotes}
              onAddNote={() => setAddNoteOpen(true)}
              onAttachPrescriptionScan={handleAttachPrescriptionScan}
              onEditPatient={() => setEditPatientOpen(true)}
              onEditingRxChange={setEditingRx}
              onRecordMeasurement={() => setMeasurementModalOpen(true)}
              onRxChange={setRx}
              onSavePrescription={handleSavePrescription}
              onViewOrders={() => setViewOrdersOpen(true)}
              patient={selectedPatient}
              prescriptions={prescriptions}
              rx={rx}
            />
          ) : (
            <PatientEmptyState />
          )}
        </div>
      </div>

      <NewPatientModal
        open={newPatientOpen}
        onClose={() => setNewPatientOpen(false)}
      />
      {selectedPatient ? (
        <>
          <EditPatientModal
            key={selectedPatient.id}
            open={editPatientOpen}
            onClose={() => setEditPatientOpen(false)}
            patient={selectedPatient}
          />
          <ViewOrdersModal
            open={viewOrdersOpen}
            onClose={() => setViewOrdersOpen(false)}
            patient={selectedPatient}
            orders={customerOrders}
            onChanged={async () => {
              await Promise.all([
                queryClient.invalidateQueries({
                  queryKey: ['customer', selectedPatient.id],
                }),
                queryClient.invalidateQueries({ queryKey: ['customers'] }),
                queryClient.invalidateQueries({ queryKey: ['dashboard-data'] }),
                queryClient.invalidateQueries({ queryKey: ['inventory'] }),
                queryClient.invalidateQueries({ queryKey: ['pos-products'] }),
              ])
            }}
          />
        </>
      ) : null}
      <AddNoteModal
        open={addNoteOpen}
        onClose={() => setAddNoteOpen(false)}
        customerId={selectedPatient?.id}
      />
      <RecordMeasurementModal
        open={measurementModalOpen}
        onClose={() => setMeasurementModalOpen(false)}
        customerId={selectedPatient?.id}
      />
    </AppLayout>
  )
}

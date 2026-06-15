import { ClinicalNotesCard } from "@/features/customers/components/clinical-notes-card";
import { FamilyCard } from "@/features/customers/components/family-card";
import { MeasurementCard } from "@/features/customers/components/measurement-card";
import { PatientProfileHeader } from "@/features/customers/components/patient-profile-header";
import { PrescriptionCard } from "@/features/customers/components/prescription-card";
import type { Patient, PrescriptionFormValues } from "@/features/customers/types";
import type { CustomerNoteRow, MeasurementSummaryRow, PrescriptionRow } from "#/platform/customers/server/list-customers";

export function PatientDetailPane({
  editingRx,
  isSavingPrescription,
  isUploadingPrescriptionScan,
  measurements,
  notes,
  onAddNote,
  onAttachPrescriptionScan,
  onEditPatient,
  onEditingRxChange,
  onRecordMeasurement,
  onRxChange,
  onSavePrescription,
  onViewOrders,
  patient,
  prescriptions,
  rx,
}: {
  editingRx: boolean;
  isSavingPrescription: boolean;
  isUploadingPrescriptionScan: boolean;
  measurements: MeasurementSummaryRow[];
  notes: CustomerNoteRow[];
  onAddNote: () => void;
  onAttachPrescriptionScan: (payload: { fileName: string; mimeType: string; dataUrl: string }) => Promise<void>;
  onEditPatient: () => void;
  onEditingRxChange: (editing: boolean) => void;
  onRecordMeasurement: () => void;
  onRxChange: (next: PrescriptionFormValues) => void;
  onSavePrescription: () => Promise<void>;
  onViewOrders: () => void;
  patient: Patient;
  prescriptions: PrescriptionRow[];
  rx: PrescriptionFormValues;
}) {
  return (
    <>
      <PatientProfileHeader
        patient={patient}
        onEditProfile={onEditPatient}
        onViewOrders={onViewOrders}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <PrescriptionCard
            editing={editingRx}
            isSaving={isSavingPrescription}
            isUploading={isUploadingPrescriptionScan}
            onAttachScan={onAttachPrescriptionScan}
            onEditingChange={onEditingRxChange}
            onRxChange={onRxChange}
            onSave={onSavePrescription}
            prescriptions={prescriptions}
            rx={rx}
          />
        </div>

        <div className="space-y-4">
          <MeasurementCard measurements={measurements} onRecord={onRecordMeasurement} />
          <FamilyCard />
          <ClinicalNotesCard notes={notes} onAddNote={onAddNote} />
        </div>
      </div>
    </>
  );
}

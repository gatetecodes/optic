import { ClinicalNotesCard } from "@/features/customers/components/clinical-notes-card";
import { FamilyCard } from "@/features/customers/components/family-card";
import { PatientProfileHeader } from "@/features/customers/components/patient-profile-header";
import { PrescriptionCard } from "@/features/customers/components/prescription-card";
import type { Patient, PrescriptionFormValues } from "@/features/customers/types";
import type { CustomerNoteRow, PrescriptionRow } from "#/platform/customers/server/list-customers";

export function PatientDetailPane({
  editingRx,
  notes,
  onAddNote,
  onEditPatient,
  onEditingRxChange,
  onRxChange,
  onViewOrders,
  patient,
  prescriptions,
  rx,
}: {
  editingRx: boolean;
  notes: CustomerNoteRow[];
  onAddNote: () => void;
  onEditPatient: () => void;
  onEditingRxChange: (editing: boolean) => void;
  onRxChange: (next: PrescriptionFormValues) => void;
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
            onEditingChange={onEditingRxChange}
            onRxChange={onRxChange}
            prescriptions={prescriptions}
            rx={rx}
          />
        </div>

        <div className="space-y-4">
          <FamilyCard />
          <ClinicalNotesCard notes={notes} onAddNote={onAddNote} />
        </div>
      </div>
    </>
  );
}

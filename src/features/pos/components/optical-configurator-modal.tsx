import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, Plus, ScanLine, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { PrescriptionFormValues } from "@/features/customers/types";
import { formatDate } from "@/features/customers/utils";
import type {
  CustomerDetail,
  MeasurementSummaryRow,
  PrescriptionRow,
} from "#/platform/customers/server/list-customers";
import type { CartItem } from "@/features/pos/types";

const EMPTY_PRESCRIPTIONS: PrescriptionRow[] = [];
const EMPTY_MEASUREMENTS: MeasurementSummaryRow[] = [];

export interface OpticalBundleDraftState {
  lineGroupKey?: string;
  productIds: string[];
  prescriptionId: string | null;
  measurementIds: string[];
  frameProductId: string | null;
  lensProductId: string | null;
  accessoryProductIds: string[];
  frameDetails: Record<string, unknown> | null;
  lensDetails: Record<string, unknown> | null;
  fittingDetails: Record<string, unknown> | null;
  complianceFlags: Record<string, unknown> | null;
}

function measurementLabel(type: string) {
  switch (type) {
    case "PD":
      return "PD";
    case "MONO_PD":
      return "Mono PD";
    case "SEG_HEIGHT":
      return "Seg Height";
    case "FITTING_HEIGHT":
      return "Fitting Height";
    case "FRAME_FIT":
      return "Frame Fit";
    default:
      return type;
  }
}

function sameStringArray(left: string[], right: string[]) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function prescriptionExpiryStatus(expiresAt: string | null): "expired" | "expiring-soon" | null {
  if (!expiresAt) return null;
  const msLeft = new Date(expiresAt).getTime() - Date.now();
  if (msLeft < 0) return "expired";
  if (msLeft < 30 * 24 * 60 * 60 * 1000) return "expiring-soon";
  return null;
}

function measurementValueSummary(values: Record<string, string>): string {
  return Object.values(values).map(String).join(" · ");
}

function validateBundleSelection(
  requiresPrescription: boolean,
  selectedPrescriptionId: string | null,
  requiresMeasurements: boolean,
  selectedMeasurementIds: string[],
): string | null {
  if (requiresPrescription && !selectedPrescriptionId) {
    return "Select or save a prescription before continuing.";
  }
  if (requiresMeasurements && selectedMeasurementIds.length === 0) {
    return "Capture or select measurements before continuing.";
  }
  return null;
}

function MeasurementRow({
  measurement,
  selected,
  onToggle,
}: Readonly<{
  measurement: MeasurementSummaryRow;
  selected: boolean;
  onToggle: () => void;
}>) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors hover:bg-muted"
      style={selected ? { borderColor: "#2d8a9e", background: "rgba(45,138,158,0.05)" } : {}}
    >
      <div>
        <p className="text-xs font-semibold text-foreground">{measurementLabel(measurement.measurementType)}</p>
        <p className="text-[11px] text-muted-foreground">{formatDate(measurement.capturedAt)}</p>
      </div>
      <Badge variant="secondary" className="text-[10px]">
        {measurementValueSummary(measurement.values)}
      </Badge>
    </button>
  );
}

export function OpticalConfiguratorModal({
  customerDetail,
  measurements,
  onApply,
  onCapturePd,
  onClose,
  onSavePaperPrescription,
  open,
  opticalItems,
  requiresMeasurements,
  requiresPrescription,
  saving,
  selectedBundle,
}: {
  customerDetail: CustomerDetail | undefined;
  measurements: MeasurementSummaryRow[];
  onApply: (bundle: OpticalBundleDraftState) => void;
  onCapturePd: (od: string, os: string) => Promise<void>;
  onClose: () => void;
  onSavePaperPrescription: (rx: PrescriptionFormValues) => Promise<PrescriptionRow | void>;
  open: boolean;
  opticalItems: CartItem[];
  requiresMeasurements: boolean;
  requiresPrescription: boolean;
  saving: boolean;
  selectedBundle: OpticalBundleDraftState | null;
}) {
  const prescriptions = customerDetail?.prescriptions ?? EMPTY_PRESCRIPTIONS;
  const availableMeasurements = measurements ?? EMPTY_MEASUREMENTS;
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState<string | null>(selectedBundle?.prescriptionId ?? null);
  const [selectedMeasurementIds, setSelectedMeasurementIds] = useState<string[]>(selectedBundle?.measurementIds ?? []);
  const [paperRxOpen, setPaperRxOpen] = useState(false);
  const [odPdValue, setOdPdValue] = useState("");
  const [osPdValue, setOsPdValue] = useState("");
  const [showAllMeasurements, setShowAllMeasurements] = useState(false);
  const [savingRx, setSavingRx] = useState(false);
  const [savingMeasurement, setSavingMeasurement] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rxForm, setRxForm] = useState<PrescriptionFormValues>({
    od_sph: "",
    od_cyl: "",
    od_axis: "",
    od_add: "",
    os_sph: "",
    os_cyl: "",
    os_axis: "",
    os_add: "",
    pd: "",
  });

  const selectedPrescription = prescriptions.find((p) => p.id === selectedPrescriptionId) ?? null;
  const selectedPrescriptionExpiry = selectedPrescription
    ? prescriptionExpiryStatus(selectedPrescription.expiresAt)
    : null;

  const defaultPrescriptionId = selectedBundle?.prescriptionId ?? prescriptions.at(0)?.id ?? null;
  const defaultMeasurementIds = useMemo(
    () => selectedBundle?.measurementIds ?? availableMeasurements.slice(0, 1).map((measurement) => measurement.id),
    [availableMeasurements, selectedBundle?.measurementIds],
  );
  const defaultMeasurementSignature = defaultMeasurementIds.join("|");

  useEffect(() => {
    if (!open) return;
    setSelectedPrescriptionId((current) => (current === defaultPrescriptionId ? current : defaultPrescriptionId));
    setSelectedMeasurementIds((current) =>
      sameStringArray(current, defaultMeasurementIds) ? current : defaultMeasurementIds,
    );
    setError((current) => (current === null ? current : null));
  }, [defaultMeasurementIds, defaultMeasurementSignature, defaultPrescriptionId, open]);

  const grouped = useMemo(() => {
    const frame = opticalItems.find((item) => item.category === "Frames") ?? null;
    const lens = opticalItems.find((item) => item.category === "Lenses") ?? null;
    const accessories = opticalItems.filter((item) => item.category !== "Frames" && item.category !== "Lenses");
    return { frame, lens, accessories };
  }, [opticalItems]);

  const handleSavePaperRx = async () => {
    setSavingRx(true);
    setError(null);
    try {
      const created = await onSavePaperPrescription(rxForm);
      if (created?.id) {
        setSelectedPrescriptionId(created.id);
        setPaperRxOpen(false);
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save prescription.");
    } finally {
      setSavingRx(false);
    }
  };

  const handleCapturePd = async () => {
    setSavingMeasurement(true);
    setError(null);
    try {
      await onCapturePd(odPdValue, osPdValue);
      setOdPdValue("");
      setOsPdValue("");
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : "Could not save measurement.");
    } finally {
      setSavingMeasurement(false);
    }
  };

  const handleApply = () => {
    const validationError = validateBundleSelection(
      requiresPrescription,
      selectedPrescriptionId,
      requiresMeasurements,
      selectedMeasurementIds,
    );
    if (validationError) {
      setError(validationError);
      return;
    }

    onApply({
      lineGroupKey: selectedBundle?.lineGroupKey,
      productIds: opticalItems.map((item) => item.id),
      prescriptionId: selectedPrescriptionId,
      measurementIds: selectedMeasurementIds,
      frameProductId: grouped.frame?.id ?? null,
      lensProductId: grouped.lens?.id ?? null,
      accessoryProductIds: grouped.accessories.map((item) => item.id),
      frameDetails: grouped.frame ? { name: grouped.frame.name, sku: grouped.frame.sku } : null,
      lensDetails: grouped.lens ? { name: grouped.lens.name, sku: grouped.lens.sku } : null,
      fittingDetails: selectedMeasurementIds.length ? { measurementIds: selectedMeasurementIds } : null,
      complianceFlags: {
        prescriptionAttached: Boolean(selectedPrescriptionId),
        measurementsReady: selectedMeasurementIds.length > 0,
      },
    });
    onClose();
  };

  const toggleMeasurement = (id: string) => {
    setSelectedMeasurementIds((current) =>
      current.includes(id) ? current.filter((m) => m !== id) : [...current, id],
    );
  };

  const hiddenMeasurementCount = availableMeasurements.length - 6;
  const showMoreLabel = `Show ${hiddenMeasurementCount} more measurement${hiddenMeasurementCount === 1 ? "" : "s"}`;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Optical Configurator</DialogTitle>
          <p className="text-xs text-muted-foreground">Attach Rx, measurements, and bundle details to the current cart.</p>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 md:grid-cols-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Frame</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{grouped.frame?.name ?? "Not selected"}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Lens</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{grouped.lens?.name ?? "Not selected"}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Accessories</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {grouped.accessories.length > 0 ? grouped.accessories.map((item) => item.name).join(", ") : "None"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge className="border-0 text-[10px]" style={{ background: requiresPrescription ? "rgba(245,158,11,0.14)" : "rgba(34,197,94,0.12)", color: requiresPrescription ? "#b45309" : "#15803d" }}>
              {requiresPrescription ? "Prescription required" : "Prescription optional"}
            </Badge>
            <Badge className="border-0 text-[10px]" style={{ background: requiresMeasurements ? "rgba(245,158,11,0.14)" : "rgba(34,197,94,0.12)", color: requiresMeasurements ? "#b45309" : "#15803d" }}>
              {requiresMeasurements ? "Measurements required" : "Measurements optional"}
            </Badge>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Prescription</Label>
              <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setPaperRxOpen((current) => !current)}>
                <ScanLine className="mr-1 h-3 w-3" /> {paperRxOpen ? "Hide Paper Rx" : "Enter Paper Rx"}
              </Button>
            </div>
            <Select value={selectedPrescriptionId ?? "none"} onValueChange={(value) => setSelectedPrescriptionId(value === "none" ? null : value)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select prescription" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none" className="text-sm">No prescription selected</SelectItem>
                {prescriptions.map((prescription) => {
                  const expiry = prescriptionExpiryStatus(prescription.expiresAt);
                  let expirySuffix = "";
                  if (expiry === "expired") expirySuffix = " · Expired";
                  else if (expiry === "expiring-soon") expirySuffix = " · Expiring soon";
                  return (
                    <SelectItem key={prescription.id} value={prescription.id} className="text-sm">
                      {formatDate(prescription.date)} · Version {prescription.version}{expirySuffix}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            {selectedPrescriptionExpiry && selectedPrescription && (
              <div
                className="flex items-start gap-2 rounded-lg px-3 py-2"
                style={{
                  background: selectedPrescriptionExpiry === "expired" ? "rgba(239,68,68,0.08)" : "rgba(245,158,11,0.1)",
                  border: `1px solid ${selectedPrescriptionExpiry === "expired" ? "rgba(239,68,68,0.25)" : "rgba(245,158,11,0.3)"}`,
                }}
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: selectedPrescriptionExpiry === "expired" ? "#dc2626" : "#b45309" }} />
                <p className="text-xs" style={{ color: selectedPrescriptionExpiry === "expired" ? "#dc2626" : "#b45309" }}>
                  {selectedPrescriptionExpiry === "expired"
                    ? `This prescription expired on ${formatDate(selectedPrescription.expiresAt ?? "")}. Consider capturing a new one.`
                    : `This prescription expires on ${formatDate(selectedPrescription.expiresAt ?? "")} — within 30 days.`}
                </p>
              </div>
            )}
            {paperRxOpen ? (
              <div className="grid grid-cols-3 gap-3 rounded-xl border border-border p-3">
                {([
                  ["OD SPH", "od_sph"],
                  ["OD CYL", "od_cyl"],
                  ["OD AXIS", "od_axis"],
                  ["OS SPH", "os_sph"],
                  ["OS CYL", "os_cyl"],
                  ["OS AXIS", "os_axis"],
                  ["ADD", "od_add"],
                  ["OS ADD", "os_add"],
                  ["PD", "pd"],
                ] as const).map(([label, key]) => (
                  <div key={key} className="space-y-1">
                    <Label className="text-[11px] font-semibold">{label}</Label>
                    <Input
                      className="h-8 text-xs"
                      value={rxForm[key]}
                      onChange={(event) => setRxForm((current) => ({ ...current, [key]: event.target.value }))}
                    />
                  </div>
                ))}
                <div className="col-span-3 flex justify-end">
                  <Button size="sm" className="h-8 text-xs" onClick={() => void handleSavePaperRx()} disabled={savingRx} style={{ background: "#2d8a9e", color: "white" }}>
                    {savingRx ? <><Loader2 className="mr-1 h-3 w-3 animate-spin" /> Saving...</> : <><Plus className="mr-1 h-3 w-3" /> Save Prescription</>}
                  </Button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Measurements</Label>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-semibold text-muted-foreground">OD</span>
                  <NumberInput value={odPdValue} onValueChange={setOdPdValue} className="h-8 w-20 text-xs" placeholder="32.0" />
                </div>
                <span className="text-xs text-muted-foreground">/</span>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-semibold text-muted-foreground">OS</span>
                  <NumberInput value={osPdValue} onValueChange={setOsPdValue} className="h-8 w-20 text-xs" placeholder="32.0" />
                </div>
                <Button size="sm" className="h-8 text-xs" variant="outline" onClick={() => void handleCapturePd()} disabled={savingMeasurement || (!odPdValue && !osPdValue)}>
                  {savingMeasurement ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Sparkles className="mr-1 h-3 w-3" />} Save PD
                </Button>
              </div>
            </div>
            <div className="space-y-2 rounded-xl border border-border p-3">
                {availableMeasurements.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No measurements on file yet.</p>
                ) : (
                  <>
                    {(showAllMeasurements ? availableMeasurements : availableMeasurements.slice(0, 6)).map((measurement) => (
                      <MeasurementRow
                        key={measurement.id}
                        measurement={measurement}
                        selected={selectedMeasurementIds.includes(measurement.id)}
                        onToggle={() => toggleMeasurement(measurement.id)}
                      />
                    ))}
                    {availableMeasurements.length > 6 && (
                      <button
                        type="button"
                        onClick={() => setShowAllMeasurements((v) => !v)}
                        className="w-full py-1.5 text-xs text-center text-[#2d8a9e] hover:underline"
                      >
                        {showAllMeasurements ? "Show fewer" : showMoreLabel}
                      </button>
                    )}
                  </>
                )}
            </div>
          </div>

          {error ? <p className="text-xs text-red-600">{error}</p> : null}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleApply} disabled={saving} style={{ background: "#1a4a6e", color: "white" }}>
            {saving ? <><Loader2 className="mr-1 h-3 w-3 animate-spin" /> Applying...</> : "Apply Bundle"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

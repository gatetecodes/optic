import { useRef } from "react";
import type { ChangeEvent } from "react";
import { AlertCircle, AlertTriangle, Edit2, Loader2, Paperclip, Printer, Save } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { readFileAsDataUrl } from "@/features/inventory/lib/read-file-as-data-url";
import { RxField } from "@/features/customers/components/rx-field";
import type { PrescriptionFormValues } from "@/features/customers/types";
import { formatDate } from "@/features/customers/utils";
import { cn } from "@/lib/utils";
import type { PrescriptionRow } from "#/platform/customers/server/list-customers";

function rxExpiryStatus(expiresAt: string | null): "expired" | "expiring-soon" | null {
  if (!expiresAt) return null;
  const msLeft = new Date(expiresAt).getTime() - Date.now();
  if (msLeft < 0) return "expired";
  if (msLeft < 30 * 24 * 60 * 60 * 1000) return "expiring-soon";
  return null;
}

export function PrescriptionCard({
  editing,
  isSaving,
  isUploading,
  onAttachScan,
  onEditingChange,
  onRxChange,
  onSave,
  prescriptions,
  rx,
}: Readonly<{
  editing: boolean;
  isSaving: boolean;
  isUploading: boolean;
  onAttachScan: (payload: { fileName: string; mimeType: string; dataUrl: string }) => Promise<void>;
  onEditingChange: (editing: boolean) => void;
  onRxChange: (next: PrescriptionFormValues) => void;
  onSave: () => Promise<void>;
  prescriptions: PrescriptionRow[];
  rx: PrescriptionFormValues;
}>) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activePrescription = prescriptions[0] ?? null;

  const handlePrimaryAction = async () => {
    if (editing) {
      await onSave();
      return;
    }
    onEditingChange(true);
  };

  const handlePickScan = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    await onAttachScan({ fileName: file.name, mimeType: file.type || "image/png", dataUrl });
    event.target.value = "";
  };

  let saveButtonContent = <><Edit2 className="w-3 h-3 mr-1" /> Edit Rx</>;
  if (editing) saveButtonContent = <><Save className="w-3 h-3 mr-1" /> Save Rx</>;
  if (isSaving) saveButtonContent = <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</>;

  return (
    <Card className="shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-sm font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
              Eyewear Prescription
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Current active prescription</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="h-7 text-xs">
              <Printer className="w-3 h-3 mr-1" /> Print
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              disabled={isUploading || !activePrescription}
              onClick={() => fileInputRef.current?.click()}
            >
              {isUploading ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Paperclip className="w-3 h-3 mr-1" />}
              Attach Scan
            </Button>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePickScan} />
            <Button
              size="sm"
              className="h-7 text-xs"
              onClick={() => void handlePrimaryAction()}
              disabled={isSaving}
              style={editing ? { background: "#22c55e", color: "white" } : { background: "#2d8a9e", color: "white" }}
            >
              {saveButtonContent}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: "#e2e8f0" }}>
          <div
            className="grid grid-cols-6 gap-0 text-xs font-bold text-center py-2 px-3"
            style={{ background: "#f8fafc" }}
          >
            <div />
            <div style={{ color: "#2d8a9e" }}>SPH</div>
            <div style={{ color: "#2d8a9e" }}>CYL</div>
            <div style={{ color: "#2d8a9e" }}>AXIS</div>
            <div style={{ color: "#2d8a9e" }}>ADD</div>
            <div style={{ color: "#2d8a9e" }}>PD</div>
          </div>
          <Separator />

          <div className="grid grid-cols-6 gap-2 items-center p-3" style={{ background: "rgba(45,138,158,0.03)" }}>
            <div>
              <span
                className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg"
                style={{ background: "rgba(45,138,158,0.12)", color: "#1a4a6e" }}
              >
                {"OD "}
                <span className="hidden sm:inline font-normal text-muted-foreground">(R)</span>
              </span>
            </div>
            <RxField label="" value={rx.od_sph} onChange={(value) => onRxChange({ ...rx, od_sph: value })} editing={editing} />
            <RxField label="" value={rx.od_cyl} onChange={(value) => onRxChange({ ...rx, od_cyl: value })} editing={editing} warning={Number.parseFloat(rx.od_cyl) < -3} />
            <RxField label="" value={rx.od_axis} onChange={(value) => onRxChange({ ...rx, od_axis: value })} editing={editing} />
            <RxField label="" value={rx.od_add} onChange={(value) => onRxChange({ ...rx, od_add: value })} editing={editing} />
            <RxField label="" value={rx.pd} onChange={(value) => onRxChange({ ...rx, pd: value })} editing={editing} />
          </div>
          <Separator />

          <div className="grid grid-cols-6 gap-2 items-center p-3">
            <div>
              <span
                className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg"
                style={{ background: "rgba(92,189,185,0.12)", color: "#1a4a6e" }}
              >
                {"OS "}
                <span className="hidden sm:inline font-normal text-muted-foreground">(L)</span>
              </span>
            </div>
            <RxField label="" value={rx.os_sph} onChange={(value) => onRxChange({ ...rx, os_sph: value })} editing={editing} />
            <RxField label="" value={rx.os_cyl} onChange={(value) => onRxChange({ ...rx, os_cyl: value })} editing={editing} />
            <RxField label="" value={rx.os_axis} onChange={(value) => onRxChange({ ...rx, os_axis: value })} editing={editing} />
            <RxField label="" value={rx.os_add} onChange={(value) => onRxChange({ ...rx, os_add: value })} editing={editing} />
            <RxField label="" value={rx.pd} onChange={(value) => onRxChange({ ...rx, pd: value })} editing={editing} />
          </div>
        </div>

        {Number.parseFloat(rx.od_cyl) < -3 ? (
          <div className="mt-2 flex items-center gap-2 p-2 rounded-lg bg-amber-50 border border-amber-200">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
            <span className="text-xs text-amber-700 font-medium">
              The CYL value is unusually high. Please double-check before saving.
            </span>
          </div>
        ) : null}

        <div className="mt-4">
          <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">
            Prescription History
          </p>
          <div className="space-y-2">
            {prescriptions.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">No prescriptions on file yet.</p>
            ) : (
              prescriptions.map((prescription, index) => {
                const expiry = rxExpiryStatus(prescription.expiresAt);
                return (
                  <div
                    key={prescription.id}
                    className={cn(
                      "flex items-center gap-3 p-2.5 rounded-lg text-xs cursor-pointer hover:bg-muted transition-colors",
                      index === 0 ? "bg-blue-50 border border-blue-100" : "",
                    )}
                  >
                    <div className="shrink-0">
                      <p className="font-semibold text-foreground">{formatDate(prescription.date)}</p>
                      <p className="text-muted-foreground">Version {prescription.version}</p>
                      {expiry === "expired" && (
                        <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-red-600">
                          <AlertTriangle className="h-2.5 w-2.5" /> Expired
                        </span>
                      )}
                      {expiry === "expiring-soon" && (
                        <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600">
                          <AlertTriangle className="h-2.5 w-2.5" /> Expiring soon
                        </span>
                      )}
                    </div>
                    <div className="flex-1 grid grid-cols-4 gap-2 text-center">
                      <div>
                        <p className="text-muted-foreground">OD SPH</p>
                        <p className="font-semibold">{prescription.od_sph}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">OS SPH</p>
                        <p className="font-semibold">{prescription.os_sph}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">ADD</p>
                        <p className="font-semibold">
                          {prescription.od_add === prescription.os_add
                            ? prescription.od_add
                            : `${prescription.od_add} / ${prescription.os_add}`}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">PD</p>
                        <p className="font-semibold">{prescription.pd}</p>
                      </div>
                    </div>
                    {prescription.attachment ? (
                      <a
                        href={prescription.attachment.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-medium text-[#2d8a9e] hover:underline shrink-0"
                      >
                        Scan
                      </a>
                    ) : null}
                    {index === 0 ? (
                      <Badge className="text-[10px] shrink-0" style={{ background: "#2d8a9e", color: "white", border: "none" }}>
                        Active
                      </Badge>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

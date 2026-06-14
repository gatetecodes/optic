import { AlertCircle, Edit2, Printer, Save } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { RxField } from "@/features/customers/components/rx-field";
import type { PrescriptionFormValues } from "@/features/customers/types";
import { formatDate } from "@/features/customers/utils";
import { cn } from "@/lib/utils";
import type { PrescriptionRow } from "#/platform/customers/server/list-customers";

export function PrescriptionCard({
  editing,
  onEditingChange,
  onRxChange,
  prescriptions,
  rx,
}: {
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  onRxChange: (next: PrescriptionFormValues) => void;
  prescriptions: PrescriptionRow[];
  rx: PrescriptionFormValues;
}) {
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
              size="sm"
              className="h-7 text-xs"
              onClick={() => onEditingChange(!editing)}
              style={editing ? { background: "#22c55e", color: "white" } : { background: "#2d8a9e", color: "white" }}
            >
              {editing ? (
                <>
                  <Save className="w-3 h-3 mr-1" /> Save Rx
                </>
              ) : (
                <>
                  <Edit2 className="w-3 h-3 mr-1" /> Edit Rx
                </>
              )}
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
                OD
                <span className="hidden sm:inline font-normal text-muted-foreground">(R)</span>
              </span>
            </div>
            <RxField label="" value={rx.od_sph} onChange={(value) => onRxChange({ ...rx, od_sph: value })} editing={editing} />
            <RxField label="" value={rx.od_cyl} onChange={(value) => onRxChange({ ...rx, od_cyl: value })} editing={editing} warning={parseFloat(rx.od_cyl) < -3} />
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
                OS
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

        {parseFloat(rx.od_cyl) < -3 ? (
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
              prescriptions.map((prescription, index) => (
                <div
                  key={prescription.id}
                  className={cn(
                    "flex items-center gap-3 p-2.5 rounded-lg text-xs cursor-pointer hover:bg-muted transition-colors",
                    index === 0 ? "bg-blue-50 border border-blue-100" : "",
                  )}
                >
                  <div>
                    <p className="font-semibold text-foreground">{formatDate(prescription.date)}</p>
                    <p className="text-muted-foreground">Version {prescription.version}</p>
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
                      <p className="font-semibold">{prescription.add}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">PD</p>
                      <p className="font-semibold">{prescription.pd}</p>
                    </div>
                  </div>
                  {index === 0 ? (
                    <Badge className="text-[10px] flex-shrink-0" style={{ background: "#2d8a9e", color: "white", border: "none" }}>
                      Active
                    </Badge>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

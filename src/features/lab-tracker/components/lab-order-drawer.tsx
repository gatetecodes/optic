import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Calendar, Loader2, RefreshCw, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { labColumns, priorityStyles, STAGE_STYLE } from "@/features/lab-tracker/types";
import {
  assignLabTechnician,
  createRemakeLabOrder,
  listLabTechnicians,
  setLabDueDate,
  setLabVendorMode,
} from "#/verticals/optical/lab/server/lab-mutations";
import {
  getLabOrderDetail,
} from "#/verticals/optical/lab/server/list-lab-orders";
import type { LabOrderDetail, LabOrderItem } from "#/verticals/optical/lab/server/list-lab-orders";

// ---- Section components ----

function TechnicianSection({
  orderId,
  technicians,
  initialAssignedToId,
  initialName,
  onMutated,
}: Readonly<{
  orderId: string;
  technicians: Array<{ id: string; displayName: string }>;
  initialAssignedToId: string | null;
  initialName: string | null;
  onMutated: () => void;
}>) {
  const [assignedToId, setAssignedToId] = useState(initialAssignedToId ?? "");
  const [techName, setTechName] = useState(initialName ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const selected = technicians.find((t) => t.id === assignedToId);
      await assignLabTechnician({
        data: {
          id: orderId,
          assignedToId: assignedToId || null,
          technicianName: selected?.displayName ?? (techName.trim() || null),
        },
      });
      onMutated();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label className="text-xs font-semibold">Technician</Label>
      {technicians.length > 0 ? (
        <Select value={assignedToId} onValueChange={setAssignedToId}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Select technician" />
          </SelectTrigger>
          <SelectContent>
            {technicians.map((t) => (
              <SelectItem key={t.id} value={t.id} className="text-xs">
                {t.displayName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <Input
          value={techName}
          onChange={(e) => setTechName(e.target.value)}
          placeholder="Technician name"
          className="h-8 text-xs"
        />
      )}
      <Button
        size="sm"
        variant="outline"
        className="h-7 text-xs w-full"
        onClick={() => void handleSave()}
        disabled={saving}
      >
        {saving ? (
          <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</>
        ) : (
          "Assign Technician"
        )}
      </Button>
    </div>
  );
}

function DueDateSection({
  orderId,
  initialDueDate,
  onMutated,
}: Readonly<{
  orderId: string;
  initialDueDate: string | null;
  onMutated: () => void;
}>) {
  const [dueDate, setDueDate] = useState(
    initialDueDate ? initialDueDate.slice(0, 10) : "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!dueDate) {
      setError("Select a due date.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await setLabDueDate({ data: { id: orderId, dueAt: dueDate } });
      onMutated();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label className="text-xs font-semibold">Due Date</Label>
      <Input
        type="date"
        value={dueDate}
        onChange={(e) => setDueDate(e.target.value)}
        className="h-8 text-xs"
      />
      {error ? <p className="text-[11px] text-red-600">{error}</p> : null}
      <Button
        size="sm"
        variant="outline"
        className="h-7 text-xs w-full"
        onClick={() => void handleSave()}
        disabled={saving}
      >
        {saving ? (
          <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</>
        ) : (
          <><Calendar className="w-3 h-3 mr-1" /> Set Due Date</>
        )}
      </Button>
    </div>
  );
}

function VendorModeSection({
  orderId,
  initialVendorMode,
  initialVendorRef,
  onMutated,
}: Readonly<{
  orderId: string;
  initialVendorMode: "IN_HOUSE" | "OUTSOURCED";
  initialVendorRef: string | null;
  onMutated: () => void;
}>) {
  const [vendorMode, setVendorMode] = useState<"IN_HOUSE" | "OUTSOURCED">(
    initialVendorMode,
  );
  const [vendorRef, setVendorRef] = useState(initialVendorRef ?? "");
  const [saving, setSaving] = useState(false);

  const activeStyle = "border-[#2d8a9e] text-[#2d8a9e] bg-[rgba(45,138,158,0.08)]";
  const inactiveStyle = "border-border text-muted-foreground";

  const handleSave = async () => {
    setSaving(true);
    try {
      await setLabVendorMode({
        data: {
          id: orderId,
          vendorMode,
          externalVendorRef:
            vendorMode === "OUTSOURCED" ? (vendorRef.trim() || null) : null,
        },
      });
      onMutated();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label className="text-xs font-semibold">Vendor Mode</Label>
      <div className="flex gap-2">
        <button
          type="button"
          className={`flex-1 rounded-lg border py-1.5 text-xs font-semibold transition-colors ${vendorMode === "IN_HOUSE" ? activeStyle : inactiveStyle}`}
          onClick={() => setVendorMode("IN_HOUSE")}
        >
          In-House
        </button>
        <button
          type="button"
          className={`flex-1 rounded-lg border py-1.5 text-xs font-semibold transition-colors ${vendorMode === "OUTSOURCED" ? activeStyle : inactiveStyle}`}
          onClick={() => setVendorMode("OUTSOURCED")}
        >
          Outsourced
        </button>
      </div>
      {vendorMode === "OUTSOURCED" ? (
        <Input
          value={vendorRef}
          onChange={(e) => setVendorRef(e.target.value)}
          placeholder="External vendor reference"
          className="h-8 text-xs"
        />
      ) : null}
      <Button
        size="sm"
        variant="outline"
        className="h-7 text-xs w-full"
        onClick={() => void handleSave()}
        disabled={saving}
      >
        {saving ? (
          <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</>
        ) : (
          <><Building2 className="w-3 h-3 mr-1" /> Save Vendor Mode</>
        )}
      </Button>
    </div>
  );
}

function PrescriptionSummary({
  prescription,
}: Readonly<{ prescription: LabOrderDetail["prescription"] }>) {
  if (!prescription) {
    return (
      <p className="text-xs italic text-muted-foreground">
        No prescription linked to this order.
      </p>
    );
  }

  const rows = [
    {
      label: "OD",
      sph: prescription.od_sph,
      cyl: prescription.od_cyl,
      axis: prescription.od_axis,
      add: prescription.od_add,
    },
    {
      label: "OS",
      sph: prescription.os_sph,
      cyl: prescription.os_cyl,
      axis: prescription.os_axis,
      add: prescription.os_add,
    },
  ];

  return (
    <div className="overflow-hidden rounded-lg border">
      <div
        className="grid grid-cols-5 py-1.5 px-2 text-center text-[10px] font-bold"
        style={{ background: "#f8fafc" }}
      >
        <div />
        <div style={{ color: "#2d8a9e" }}>SPH</div>
        <div style={{ color: "#2d8a9e" }}>CYL</div>
        <div style={{ color: "#2d8a9e" }}>AXIS</div>
        <div style={{ color: "#2d8a9e" }}>ADD</div>
      </div>
      {rows.map((row) => (
        <div
          key={row.label}
          className="grid grid-cols-5 border-t px-2 py-1.5 text-center text-xs"
        >
          <div className="text-left text-[10px] font-bold" style={{ color: "#1a4a6e" }}>
            {row.label}
          </div>
          <div>{row.sph}</div>
          <div>{row.cyl}</div>
          <div>{row.axis}</div>
          <div>{row.add}</div>
        </div>
      ))}
    </div>
  );
}

function RemakeHistory({
  remakes,
}: Readonly<{ remakes: LabOrderDetail["remakes"] }>) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Remake History
      </p>
      {remakes.map((remake) => (
        <div
          key={remake.id}
          className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2"
        >
          <RefreshCw className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
          <div>
            <p className="text-[11px] font-semibold text-amber-800">
              {remake.status.replace(/_/g, " ")}
            </p>
            {remake.rootCause ? (
              <p className="text-[11px] text-amber-700">{remake.rootCause}</p>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

function RemakeSection({
  orderId,
  onMutated,
}: Readonly<{
  orderId: string;
  onMutated: () => void;
}>) {
  const [open, setOpen] = useState(false);
  const [rootCause, setRootCause] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (rootCause.trim().length < 3) {
      setError("Root cause must be at least 3 characters.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createRemakeLabOrder({
        data: {
          labWorkOrderId: orderId,
          rootCause: rootCause.trim(),
          dueAt: dueDate || null,
        },
      });
      setOpen(false);
      setRootCause("");
      setDueDate("");
      onMutated();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create remake.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="h-8 w-full text-xs"
        onClick={() => setOpen(true)}
      >
        <RefreshCw className="mr-1.5 h-3 w-3" /> Create Remake
      </Button>
    );
  }

  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold">Create Remake</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-muted-foreground hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">
          Root Cause <span className="text-red-500">*</span>
        </Label>
        <textarea
          className="w-full resize-none rounded-lg border border-border p-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#2d8a9e]"
          rows={2}
          placeholder="Describe why a remake is needed..."
          value={rootCause}
          onChange={(e) => setRootCause(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Due Date (Optional)</Label>
        <Input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="h-8 text-xs"
        />
      </div>
      {error ? <p className="text-[11px] text-red-600">{error}</p> : null}
      <Button
        size="sm"
        className="h-8 w-full text-xs"
        style={{ background: "#b45309", color: "white" }}
        onClick={() => void handleCreate()}
        disabled={saving}
      >
        {saving ? (
          <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Creating...</>
        ) : (
          <><RefreshCw className="w-3 h-3 mr-1" /> Confirm Remake</>
        )}
      </Button>
    </div>
  );
}

// ---- Main drawer ----

export function LabOrderDrawer({
  order,
  open,
  onClose,
}: Readonly<{
  order: LabOrderItem | null;
  open: boolean;
  onClose: () => void;
}>) {
  const queryClient = useQueryClient();

  const { data: detail, refetch } = useQuery({
    queryKey: ["lab-order-detail", order?.id],
    queryFn: () => getLabOrderDetail({ data: { id: order!.id } }),
    enabled: open && order !== null,
  });

  const { data: technicians = [] } = useQuery({
    queryKey: ["lab-technicians"],
    queryFn: () => listLabTechnicians(),
    enabled: open,
  });

  const handleMutated = async () => {
    await Promise.all([
      refetch(),
      queryClient.invalidateQueries({ queryKey: ["lab-orders"] }),
    ]);
  };

  if (!order) return null;

  const priority = priorityStyles[order.priority];
  const stageStyle = STAGE_STYLE[order.status];
  const statusLabel = labColumns.find((c) => c.id === order.status)?.label ?? order.status;

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="w-[380px] max-w-full">
        <SheetHeader>
          <div className="flex items-center gap-2 pr-6">
            <span
              className="rounded-md px-2 py-0.5 text-xs font-bold"
              style={{ background: "rgba(45,138,158,0.1)", color: "#1a4a6e" }}
            >
              {order.orderRef}
            </span>
            {detail?.isRemake ? (
              <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                Remake
              </span>
            ) : null}
          </div>
          <SheetTitle style={{ fontFamily: "Sora, sans-serif" }}>
            {order.patient}
          </SheetTitle>
          <SheetDescription>
            {order.frame} · {order.lensType}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Stage:</span>
            <span
              className="rounded-md px-2 py-0.5 text-[10px] font-bold uppercase"
              style={{ background: stageStyle.bg, color: stageStyle.color }}
            >
              {statusLabel}
            </span>
            <span
              className="rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase"
              style={{ background: priority.bg, color: priority.text }}
            >
              {priority.label}
            </span>
          </div>

          <Separator />

          {detail ? (
            <>
              <TechnicianSection
                key={`tech-${detail.id}`}
                orderId={detail.id}
                technicians={technicians}
                initialAssignedToId={detail.assignedToId}
                initialName={detail.technician}
                onMutated={() => void handleMutated()}
              />

              <Separator />

              <DueDateSection
                key={`due-${detail.id}`}
                orderId={detail.id}
                initialDueDate={detail.dueDate}
                onMutated={() => void handleMutated()}
              />

              <Separator />

              <VendorModeSection
                key={`vendor-${detail.id}`}
                orderId={detail.id}
                initialVendorMode={detail.vendorMode}
                initialVendorRef={detail.externalVendorRef}
                onMutated={() => void handleMutated()}
              />

              <Separator />

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Linked Prescription
                </p>
                <PrescriptionSummary prescription={detail.prescription} />
              </div>

              {detail.remakes.length > 0 ? (
                <>
                  <Separator />
                  <RemakeHistory remakes={detail.remakes} />
                </>
              ) : null}

              <Separator />

              <RemakeSection
                key={`remake-${detail.id}`}
                orderId={detail.id}
                onMutated={() => void handleMutated()}
              />
            </>
          ) : (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

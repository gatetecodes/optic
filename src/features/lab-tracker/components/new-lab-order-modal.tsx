import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createLabWorkOrder,
  listLabTechnicians,
} from "#/verticals/optical/lab/server/lab-mutations";

export function NewLabOrderModal({
  open,
  onClose,
}: Readonly<{
  open: boolean;
  onClose: () => void;
}>) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    orderNumber: "",
    frame: "",
    lensType: "",
    assignedToId: "",
    technicianName: "",
    dueDate: "",
    notes: "",
  });

  const { data: technicians = [] } = useQuery({
    queryKey: ["lab-technicians"],
    queryFn: () => listLabTechnicians(),
    enabled: open,
  });

  const handleSave = async () => {
    if (!form.orderNumber.trim()) {
      setError("Order number is required.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const selectedTech = technicians.find((t) => t.id === form.assignedToId);
      await createLabWorkOrder({
        data: {
          orderNumber: form.orderNumber.trim(),
          frame: form.frame.trim() || undefined,
          lensType: form.lensType.trim() || undefined,
          assignedToId: form.assignedToId || null,
          technicianName: selectedTech?.displayName ?? (form.technicianName.trim() || null),
          dueAt: form.dueDate || null,
          notes: form.notes.trim() || null,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["lab-orders"] });
      setForm({ orderNumber: "", frame: "", lensType: "", assignedToId: "", technicianName: "", dueDate: "", notes: "" });
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not create lab order.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Add New Lab Order</DialogTitle>
          <p className="text-xs text-muted-foreground">Link a new lab work order to an existing sale</p>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Order Number <span className="text-red-500">*</span></Label>
            <Input
              placeholder="e.g. ORD-00123"
              className="h-9 text-sm"
              value={form.orderNumber}
              onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}
            />
            <p className="text-[11px] text-muted-foreground">Enter the sales order number this lab work is for.</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Frame</Label>
            <Input
              placeholder="e.g. Ray-Ban RB3025"
              className="h-9 text-sm"
              value={form.frame}
              onChange={(e) => setForm({ ...form, frame: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Lens Type</Label>
            <Input
              placeholder="e.g. Single Vision Zeiss"
              className="h-9 text-sm"
              value={form.lensType}
              onChange={(e) => setForm({ ...form, lensType: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Lab Technician</Label>
            {technicians.length > 0 ? (
              <Select
                value={form.assignedToId}
                onValueChange={(value) => setForm({ ...form, assignedToId: value })}
              >
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Select technician" />
                </SelectTrigger>
                <SelectContent>
                  {technicians.map((tech) => (
                    <SelectItem key={tech.id} value={tech.id} className="text-sm">
                      {tech.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                placeholder="Technician name"
                className="h-9 text-sm"
                value={form.technicianName}
                onChange={(e) => setForm({ ...form, technicianName: e.target.value })}
              />
            )}
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Due Date</Label>
            <Input
              type="date"
              className="h-9 text-sm"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
            />
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Notes (Optional)</Label>
            <textarea
              className="w-full rounded-lg border border-border p-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#2d8a9e]"
              rows={2}
              placeholder="e.g. Anti-reflective coating, check PD..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          {error ? (
            <p className="col-span-2 text-xs text-red-600">{error}</p>
          ) : null}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button
            size="sm"
            onClick={() => void handleSave()}
            disabled={saving}
            style={{ background: "#2d8a9e", color: "white" }}
          >
            {saving
              ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</>
              : <><Plus className="w-3 h-3 mr-1" /> Add Order</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

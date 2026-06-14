import { useState } from "react";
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

export function NewLabOrderModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    patient: "",
    frame: "",
    lensType: "",
    priority: "normal",
    technician: "",
    dueDate: "",
    notes: "",
  });

  const handleSave = async () => {
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 1200));
    setSaving(false);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Add New Lab Order</DialogTitle>
          <p className="text-xs text-muted-foreground">Create a new optical lab order</p>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Patient Name</Label>
            <Input placeholder="e.g. Uwimana Claudette" className="h-9 text-sm" value={form.patient} onChange={(event) => setForm({ ...form, patient: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Frame</Label>
            <Input placeholder="e.g. Ray-Ban RB3025" className="h-9 text-sm" value={form.frame} onChange={(event) => setForm({ ...form, frame: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Lens Type</Label>
            <Input placeholder="e.g. Single Vision Zeiss" className="h-9 text-sm" value={form.lensType} onChange={(event) => setForm({ ...form, lensType: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Priority</Label>
            <Select value={form.priority} onValueChange={(value) => setForm({ ...form, priority: value })}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="normal" className="text-sm">Normal</SelectItem>
                <SelectItem value="rush" className="text-sm">Rush</SelectItem>
                <SelectItem value="urgent" className="text-sm">Urgent</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Lab Technician</Label>
            <Select value={form.technician} onValueChange={(value) => setForm({ ...form, technician: value })}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select technician" /></SelectTrigger>
              <SelectContent>
                {["Alexis T.", "Marie R.", "Jean K.", "Sara M.", "Patrick N."].map((technician) => (
                  <SelectItem key={technician} value={technician} className="text-sm">{technician}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Due Date</Label>
            <Input type="date" className="h-9 text-sm" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Notes (Optional)</Label>
            <textarea
              className="w-full rounded-lg border border-border p-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#2d8a9e]"
              rows={2}
              placeholder="e.g. Anti-reflective coating, Check PD..."
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
            />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving} style={{ background: "#2d8a9e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</> : <><Plus className="w-3 h-3 mr-1" /> Add Order</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

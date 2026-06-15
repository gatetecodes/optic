import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { addCustomerNote } from "#/platform/customers/server/customer-mutations";

export function AddNoteModal({
  open,
  onClose,
  customerId,
}: {
  open: boolean;
  onClose: () => void;
  customerId: string | undefined;
}) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!customerId || !note.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await addCustomerNote({ data: { customerId, note: note.trim() } });
      await queryClient.invalidateQueries({ queryKey: ["customer", customerId] });
      setNote("");
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save note.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Add Note</DialogTitle>
          <p className="text-xs text-muted-foreground">Add a clinical note for this patient</p>
        </DialogHeader>
        <div className="space-y-2 py-1">
          <Label className="text-xs font-semibold">Note</Label>
          <textarea
            className="w-full rounded-lg border border-border p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#2d8a9e]"
            rows={4}
            placeholder="Write a clinical note here..."
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        {error ? <p className="px-1 text-xs text-red-600">{error}</p> : null}
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving || !note.trim()} style={{ background: "#2d8a9e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</> : <><Plus className="w-3 h-3 mr-1" /> Add</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

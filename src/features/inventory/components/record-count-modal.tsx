import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import type { InventoryItemView } from "@/features/inventory/types";
import { recordStockCount } from "#/platform/inventory/server/inventory-ops";

export function RecordCountModal({
  open,
  onClose,
  item,
}: {
  open: boolean;
  onClose: () => void;
  item: InventoryItemView | null;
}) {
  const queryClient = useQueryClient();
  const [counted, setCounted] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!item) return;
    setSaving(true);
    setError(null);
    try {
      await recordStockCount({ data: { productId: item.id, countedQuantity: parseInt(counted || "0", 10) } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory-procurement"] }),
      ]);
      setCounted("");
      onClose();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Could not record the count.");
    } finally {
      setSaving(false);
    }
  };

  if (!item) return null;

  const variance = counted === "" ? null : parseInt(counted || "0", 10) - item.qty;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Record Stock Count</DialogTitle>
          <p className="text-xs text-muted-foreground">{item.name} · {item.sku}</p>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "rgba(45,138,158,0.07)" }}>
            <div>
              <p className="text-xs text-muted-foreground">System quantity</p>
              <p className="text-2xl font-bold" style={{ fontFamily: "Sora, sans-serif", color: "#0c2340" }}>{item.qty}</p>
            </div>
            <div className="text-muted-foreground px-2">→</div>
            <div>
              <p className="text-xs text-muted-foreground">Counted</p>
              <p className="text-2xl font-bold" style={{ fontFamily: "Sora, sans-serif", color: "#2d8a9e" }}>{counted || "—"}</p>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Counted Quantity</Label>
            <NumberInput placeholder="0" className="h-9 text-sm" value={counted} onValueChange={setCounted} />
          </div>
          {variance !== null && variance !== 0 && (
            <div
              className="flex items-center justify-between p-2.5 rounded-xl text-sm"
              style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.3)" }}
            >
              <span className="text-xs font-semibold" style={{ color: "#d97706" }}>
                Variance ({variance > 0 ? "surplus" : "shortage"})
              </span>
              <span className="font-bold" style={{ color: "#d97706" }}>{variance > 0 ? "+" : ""}{variance}</span>
            </div>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving || counted === ""} style={{ background: "#2d8a9e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</> : <><ClipboardCheck className="w-3 h-3 mr-1" /> Apply Count</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

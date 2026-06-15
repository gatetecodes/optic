import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { InventoryItemView } from "@/features/inventory/types";
import { adjustStock } from "#/platform/catalog/server/product-mutations";

export function AdjustStockModal({
  open,
  onClose,
  item,
}: {
  open: boolean;
  onClose: () => void;
  item: InventoryItemView | null;
}) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [adjustQty, setAdjustQty] = useState("");
  const [reason, setReason] = useState("received");

  const handleSave = async () => {
    if (!item) return;
    setSaving(true);
    try {
      await adjustStock({ data: { id: item.id, delta: parseInt(adjustQty || "0", 10), reason } });
      await queryClient.invalidateQueries({ queryKey: ["inventory"] });
      setAdjustQty("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Adjust Stock Quantity</DialogTitle>
          <p className="text-xs text-muted-foreground">{item.name}</p>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "rgba(45,138,158,0.07)" }}>
            <div>
              <p className="text-xs text-muted-foreground">Current Quantity</p>
              <p className="text-2xl font-bold" style={{ fontFamily: "Sora, sans-serif", color: "#0c2340" }}>{item.qty}</p>
            </div>
            <div className="text-muted-foreground px-2">→</div>
            <div>
              <p className="text-xs text-muted-foreground">New Quantity</p>
              <p className="text-2xl font-bold" style={{ fontFamily: "Sora, sans-serif", color: "#2d8a9e" }}>
                {adjustQty ? Math.max(0, item.qty + parseInt(adjustQty || "0", 10)) : "—"}
              </p>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Adjustment Amount (+ or -)</Label>
            <NumberInput placeholder="+10 or -3" className="h-9 text-sm" value={adjustQty} onValueChange={setAdjustQty} allowNegative />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Reason</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="received" className="text-sm">New Stock Received</SelectItem>
                <SelectItem value="damaged" className="text-sm">Damaged Goods</SelectItem>
                <SelectItem value="sold" className="text-sm">Sold</SelectItem>
                <SelectItem value="correction" className="text-sm">Stock Correction</SelectItem>
                <SelectItem value="return" className="text-sm">Returned Goods</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving || !adjustQty} style={{ background: "#2d8a9e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</> : <><RefreshCw className="w-3 h-3 mr-1" /> Adjust Quantity</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

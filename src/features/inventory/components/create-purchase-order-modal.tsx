import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { createPurchaseOrder } from "#/platform/inventory/server/procurement";
import type { ReorderSuggestionRow } from "#/platform/inventory/server/procurement";

export function CreatePurchaseOrderModal({
  open,
  onClose,
  item,
}: {
  open: boolean;
  onClose: () => void;
  item: ReorderSuggestionRow | null;
}) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [supplierName, setSupplierName] = useState("Vision Source Supply");
  const [quantityOrdered, setQuantityOrdered] = useState("");
  const [unitCost, setUnitCost] = useState("");

  useEffect(() => {
    if (item) {
      setQuantityOrdered(String(item.suggestedQuantity));
      setUnitCost("");
      setError(null);
    }
  }, [item]);

  if (!item) return null;

  const handleSave = async () => {
    const parsedQuantityOrdered = Number(quantityOrdered);
    const parsedUnitCost = Number(unitCost);

    if (Number.isNaN(parsedQuantityOrdered) || Number.isNaN(parsedUnitCost)) {
      setError("Enter valid numbers for quantity and unit cost.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await createPurchaseOrder({
        data: {
          productId: item.productId,
          supplierName,
          quantityOrdered: parsedQuantityOrdered,
          unitCost: parsedUnitCost,
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory-procurement"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
      ]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create purchase order.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Create Purchase Order</DialogTitle>
          <p className="text-xs text-muted-foreground">Raise a supplier order for {item.productName}</p>
        </DialogHeader>
        <div className="space-y-3 py-1">
          <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">On hand</span><span className="font-semibold text-foreground">{item.onHandQuantity}</span></div>
            <div className="mt-1 flex justify-between"><span className="text-muted-foreground">Reorder point</span><span className="font-semibold text-foreground">{item.reorderPoint}</span></div>
            <div className="mt-1 flex justify-between"><span className="text-muted-foreground">Suggested</span><span className="font-semibold" style={{ color: "#2d8a9e" }}>{item.suggestedQuantity}</span></div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Supplier</Label>
            <Input className="h-9 text-sm" value={supplierName} onChange={(event) => setSupplierName(event.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Quantity</Label>
              <NumberInput className="h-9 text-sm" value={quantityOrdered} onValueChange={setQuantityOrdered} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Unit Cost <span className="ml-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">RWF</span></Label>
              <NumberInput className="h-9 text-sm" value={unitCost} onValueChange={setUnitCost} />
            </div>
          </div>
          {error ? <p className="text-xs text-red-600">{error}</p> : null}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving || !supplierName.trim() || Number(quantityOrdered) <= 0 || Number(unitCost) <= 0}
            style={{ background: "#2d8a9e", color: "white" }}
          >
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</> : "Create PO"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

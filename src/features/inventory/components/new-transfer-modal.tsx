import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createTransfer, listTenantBranches } from "#/platform/inventory/server/inventory-ops";
import { listInventoryTransferProducts } from "#/platform/inventory/server/list-inventory";

export function NewTransferModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { data: branches = [] } = useQuery({
    queryKey: ["tenant-branches"],
    queryFn: () => listTenantBranches(),
    enabled: open,
  });
  const { data: products = [] } = useQuery({
    queryKey: ["inventory-transfer-products"],
    queryFn: () => listInventoryTransferProducts(),
    enabled: open,
  });

  const [productId, setProductId] = useState("");
  const [fromBranchId, setFromBranchId] = useState("");
  const [toBranchId, setToBranchId] = useState("");
  const [qty, setQty] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await createTransfer({
        data: { fromBranchId, toBranchId, productId, quantity: parseInt(qty || "0", 10) },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory-transfers"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
      ]);
      onClose();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Could not create the transfer.");
    } finally {
      setSaving(false);
    }
  };

  const valid =
    productId && fromBranchId && toBranchId && fromBranchId !== toBranchId && parseInt(qty || "0", 10) > 0;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>New Stock Transfer</DialogTitle>
          <p className="text-xs text-muted-foreground">Move stock between branches</p>
        </DialogHeader>
        <div className="space-y-3 py-1">
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Product</Label>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select a product" /></SelectTrigger>
              <SelectContent>
                {products.map((product) => (
                  <SelectItem key={product.id} value={product.id} className="text-sm">
                    {product.name} · {product.quantity} on hand
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">From</Label>
              <Select value={fromBranchId} onValueChange={setFromBranchId}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Source" /></SelectTrigger>
                <SelectContent>
                  {branches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id} className="text-sm">{branch.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">To</Label>
              <Select value={toBranchId} onValueChange={setToBranchId}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Destination" /></SelectTrigger>
                <SelectContent>
                  {branches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id} className="text-sm">{branch.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Quantity</Label>
            <NumberInput placeholder="0" className="h-9 text-sm" value={qty} onValueChange={setQty} />
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving || !valid} style={{ background: "#2d8a9e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Sending...</> : <><ArrowLeftRight className="w-3 h-3 mr-1" /> Send Transfer</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { InventoryItemView } from "@/features/inventory/types";
import { deleteProduct } from "#/platform/catalog/server/product-mutations";

export function DeleteProductModal({
  open,
  onClose,
  item,
}: {
  open: boolean;
  onClose: () => void;
  item: InventoryItemView | null;
}) {
  const queryClient = useQueryClient();
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!item) return;
    setDeleting(true);
    try {
      await deleteProduct({ data: { id: item.id } });
      await queryClient.invalidateQueries({ queryKey: ["inventory"] });
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif", color: "#dc2626" }}>Delete Product</DialogTitle>
        </DialogHeader>
        <div className="py-2">
          <p className="text-sm text-foreground mb-1">Are you sure you want to delete <span className="font-semibold">{item.name}</span>?</p>
          <p className="text-xs text-muted-foreground">It will be removed from the active catalog. Historical orders are preserved.</p>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleDelete} disabled={deleting} style={{ background: "#dc2626", color: "white" }}>
            {deleting ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Deleting...</> : <><Trash2 className="w-3 h-3 mr-1" /> Yes, Delete</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

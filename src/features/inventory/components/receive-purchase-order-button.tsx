import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, CheckCircle2, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { receivePurchaseOrder, type PurchaseOrderRow } from "#/platform/inventory/server/procurement";

export function ReceivePurchaseOrderButton({
  purchaseOrder,
}: {
  purchaseOrder: PurchaseOrderRow;
}) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);

  const handleReceive = async () => {
    setSaving(true);
    try {
      await receivePurchaseOrder({ data: { purchaseOrderId: purchaseOrder.id } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory-procurement"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-data"] }),
      ]);
    } finally {
      setSaving(false);
    }
  };

  if (purchaseOrder.status === "RECEIVED") {
    return <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 whitespace-nowrap"><CheckCircle2 className="w-3.5 h-3.5" /> Received</span>;
  }

  if (purchaseOrder.status === "CANCELLED") {
    return <span className="text-xs text-muted-foreground">Cancelled</span>;
  }

  return (
    <Button size="sm" className="h-7 text-xs" disabled={saving} onClick={handleReceive} style={{ background: "#1a4a6e", color: "white" }}>
      {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Receiving...</> : <><ArrowDownToLine className="w-3 h-3 mr-1" /> Receive</>}
    </Button>
  );
}

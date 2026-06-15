import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, CheckCircle2, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { receiveTransfer } from "#/platform/inventory/server/inventory-ops";
import type { TransferRow } from "#/platform/inventory/server/inventory-ops";

export function ReceiveTransferButton({ transfer }: { transfer: TransferRow }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (transfer.status === "RECEIVED") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" /> Received
      </span>
    );
  }

  if (transfer.status === "CANCELLED") {
    return <span className="text-xs text-muted-foreground">Cancelled</span>;
  }

  const handleReceive = async () => {
    setSaving(true);
    setError(null);
    try {
      await receiveTransfer({ data: { transferId: transfer.id } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory-transfers"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory-procurement"] }),
      ]);
    } catch (caughtError) {
      console.error("Failed to receive transfer", caughtError);
      setError(caughtError instanceof Error ? caughtError.message : "Could not receive transfer.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-1">
      <Button size="sm" className="h-7 text-xs" disabled={saving} onClick={handleReceive} style={{ background: "#1a4a6e", color: "white" }}>
        {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Receiving...</> : <><ArrowDownToLine className="w-3 h-3 mr-1" /> Receive</>}
      </Button>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

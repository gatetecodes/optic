import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CurrencyAmount } from "@/components/ui/currency-amount";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import {
  closeCashSession,
  getActiveCashSession,
  listCashSessions,
  openCashSession,
} from "#/platform/sales/server/cash-session";

export function CashDrawerModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { data: active, isPending } = useQuery({
    queryKey: ["cash-session"],
    queryFn: () => getActiveCashSession(),
    enabled: open,
  });
  const { data: history = [] } = useQuery({
    queryKey: ["cash-sessions"],
    queryFn: () => listCashSessions(),
    enabled: open,
  });

  const [openingAmount, setOpeningAmount] = useState("");
  const [closingAmount, setClosingAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["cash-session"] }),
      queryClient.invalidateQueries({ queryKey: ["cash-sessions"] }),
    ]);

  const handleOpenDrawer = async () => {
    setBusy(true);
    setError(null);
    try {
      await openCashSession({ data: { openingAmount: Number(openingAmount) || 0 } });
      setOpeningAmount("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the drawer.");
    } finally {
      setBusy(false);
    }
  };

  const handleCloseDrawer = async () => {
    if (!active) return;
    setBusy(true);
    setError(null);
    try {
      await closeCashSession({ data: { sessionId: active.id, closingAmount: Number(closingAmount) || 0 } });
      setClosingAmount("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reconcile the drawer.");
    } finally {
      setBusy(false);
    }
  };

  const counted = Number(closingAmount);
  const previewVariance = active && closingAmount !== "" ? counted - active.expectedAmount : null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Cash Drawer</DialogTitle>
          <p className="text-xs text-muted-foreground">Open the till and reconcile cash at end of day</p>
        </DialogHeader>

        {isPending ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
        ) : active ? (
          <div className="space-y-3 py-1">
            <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground text-xs">Opening float</span><span className="font-medium"><CurrencyAmount amount={active.openingAmount} amountClassName="font-medium" /></span></div>
              <div className="flex justify-between"><span className="text-muted-foreground text-xs">Cash collected ({active.paymentCount})</span><span className="font-medium"><CurrencyAmount amount={active.cashCollected} amountClassName="font-medium" /></span></div>
              <div className="flex justify-between pt-1.5 border-t border-border font-bold" style={{ color: "#0c2340" }}>
                <span className="text-sm">Expected in drawer</span><span><CurrencyAmount amount={active.expectedAmount} amountClassName="font-bold" /></span>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Counted Cash <span className="ml-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">RWF</span></Label>
              <NumberInput placeholder="0" className="h-9 text-sm" value={closingAmount} onValueChange={setClosingAmount} />
            </div>
            {previewVariance !== null ? (
              <div
                className="flex items-center justify-between p-2.5 rounded-xl text-sm"
                style={{
                  background: previewVariance === 0 ? "rgba(34,197,94,0.08)" : "rgba(245,158,11,0.08)",
                  border: `1px solid ${previewVariance === 0 ? "rgba(34,197,94,0.3)" : "rgba(245,158,11,0.3)"}`,
                }}
              >
                <span className="text-xs font-semibold" style={{ color: previewVariance === 0 ? "#16a34a" : "#d97706" }}>
                  {previewVariance === 0 ? "Balanced" : previewVariance > 0 ? "Over" : "Short"}
                </span>
                <span className="font-bold" style={{ color: previewVariance === 0 ? "#16a34a" : "#d97706" }}>
                  <CurrencyAmount amount={Math.abs(previewVariance)} amountClassName="font-bold" />
                </span>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-3 py-1">
            <p className="text-sm text-muted-foreground">No cash session is open. Enter the opening float to start the day.</p>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Opening Float <span className="ml-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">RWF</span></Label>
              <NumberInput placeholder="0" className="h-9 text-sm" value={openingAmount} onValueChange={setOpeningAmount} />
            </div>
          </div>
        )}

        {history.length > 0 ? (
          <div className="pt-2 border-t border-border">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Recent reconciliations</p>
            <div className="space-y-1.5 max-h-32 overflow-y-auto">
              {history.map((session) => (
                <div key={session.id} className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{new Date(session.closedAt).toLocaleDateString("en-US", { day: "numeric", month: "short" })}</span>
                  <span className="text-muted-foreground"><CurrencyAmount amount={session.closingAmount} /></span>
                  <span
                    className="font-semibold"
                    style={{ color: session.varianceAmount === 0 ? "#16a34a" : "#d97706" }}
                  >
                    {session.varianceAmount === 0 ? "Balanced" : `${session.varianceAmount > 0 ? "+" : ""}${session.varianceAmount.toLocaleString()}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {error ? <p className="text-xs text-red-600">{error}</p> : null}

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
          {active ? (
            <Button size="sm" onClick={handleCloseDrawer} disabled={busy || closingAmount === ""} style={{ background: "#1a4a6e", color: "white" }}>
              {busy ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Reconciling…</> : "Close & Reconcile"}
            </Button>
          ) : (
            <Button size="sm" onClick={handleOpenDrawer} disabled={busy || openingAmount === ""} style={{ background: "#2d8a9e", color: "white" }}>
              {busy ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Opening…</> : "Open Drawer"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

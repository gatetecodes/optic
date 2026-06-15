import { useState } from "react";
import { FlaskConical, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CurrencyAmount } from "@/components/ui/currency-amount";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Patient } from "@/features/customers/types";
import { formatDate } from "@/features/customers/utils";
import type { CustomerOrderRow } from "#/platform/customers/server/list-customers";
import { refundOrder, settleOrderBalance } from "#/platform/sales/server/checkout";
import { createLabWorkOrder } from "#/verticals/optical/lab/server/lab-mutations";

const ORDER_STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  READY: { bg: "rgba(34,197,94,0.1)", color: "#16a34a", label: "Ready" },
  COLLECTED: { bg: "rgba(148,163,184,0.1)", color: "#64748b", label: "Collected" },
  IN_FULFILLMENT: { bg: "rgba(245,158,11,0.1)", color: "#d97706", label: "In Fulfillment" },
  CONFIRMED: { bg: "rgba(45,138,158,0.1)", color: "#2d8a9e", label: "Confirmed" },
  DRAFT: { bg: "rgba(148,163,184,0.1)", color: "#64748b", label: "Draft" },
  REFUNDED: { bg: "rgba(239,68,68,0.1)", color: "#dc2626", label: "Refunded" },
};

type SettlementPaymentMethod = "cash" | "card" | "insurance" | "momo";

export function ViewOrdersModal({
  open,
  onClose,
  patient,
  orders,
  onChanged,
}: Readonly<{
  open: boolean;
  onClose: () => void;
  patient: Patient;
  orders: CustomerOrderRow[];
  onChanged: () => Promise<void>;
}>) {
  const [settlingOrder, setSettlingOrder] = useState<CustomerOrderRow | null>(null);
  const [refundingOrder, setRefundingOrder] = useState<CustomerOrderRow | null>(null);
  const [settlementAmount, setSettlementAmount] = useState("");
  const [settlementMethod, setSettlementMethod] = useState<SettlementPaymentMethod>("cash");
  const [refundReason, setRefundReason] = useState("Customer requested reversal");
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [sendingLabId, setSendingLabId] = useState<string | null>(null);
  const [sentLabIds, setSentLabIds] = useState<Set<string>>(new Set());
  const [sendLabError, setSendLabError] = useState<string | null>(null);

  const openSettlement = (order: CustomerOrderRow) => {
    setActionError(null);
    setSettlementMethod("cash");
    setSettlementAmount(String(order.balance));
    setSettlingOrder(order);
  };

  const openRefund = (order: CustomerOrderRow) => {
    setActionError(null);
    setRefundReason("Customer requested reversal");
    setRefundingOrder(order);
  };

  const handleSendToLab = async (order: CustomerOrderRow) => {
    setSendingLabId(order.id);
    setSendLabError(null);
    try {
      await createLabWorkOrder({ data: { orderNumber: order.orderNumber } });
      setSentLabIds((prev) => new Set(prev).add(order.id));
      await onChanged();
    } catch (err) {
      setSendLabError(err instanceof Error ? err.message : "Could not create lab order.");
    } finally {
      setSendingLabId(null);
    }
  };

  const handleSettleBalance = async () => {
    if (!settlingOrder) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await settleOrderBalance({
        data: {
          orderId: settlingOrder.id,
          paymentMethod: settlementMethod,
          amount: Number(settlementAmount),
        },
      });
      await onChanged();
      setSettlingOrder(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not settle the balance.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefund = async () => {
    if (!refundingOrder) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await refundOrder({
        data: {
          orderId: refundingOrder.id,
          reason: refundReason,
        },
      });
      await onChanged();
      setRefundingOrder(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not refund this order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Patient Orders</DialogTitle>
            <p className="text-xs text-muted-foreground">Order history for {patient.name}</p>
          </DialogHeader>
          <div className="space-y-2 py-1">
            {orders.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-foreground">No orders yet</p>
                <p className="text-xs text-muted-foreground">This patient has no orders on file.</p>
              </div>
            ) : (
              orders.map((order) => {
                const status = ORDER_STATUS_STYLE[order.status] ?? { bg: "rgba(148,163,184,0.1)", color: "#64748b", label: order.status };
                const showSettle = order.balance > 0 && order.status !== "REFUNDED" && order.status !== "DRAFT" && order.status !== "CANCELLED";
                const showRefund = order.refundableAmount > 0 && order.status !== "REFUNDED" && order.status !== "DRAFT" && order.status !== "CANCELLED";
                const showSendToLab = order.status === "CONFIRMED" && !sentLabIds.has(order.id);
                const isSendingThis = sendingLabId === order.id;

                return (
                  <div key={order.id} className="rounded-xl border border-border p-3 hover:bg-muted/30 transition-colors">
                    <div className="flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-xs font-bold" style={{ color: "#2d8a9e" }}>{order.orderNumber}</span>
                          <span className="text-xs text-muted-foreground">· {formatDate(order.date)}</span>
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                          <div><p>Total</p><p className="font-semibold text-foreground"><CurrencyAmount amount={order.total} amountClassName="font-semibold" /></p></div>
                          <div><p>Paid</p><p className="font-semibold text-foreground"><CurrencyAmount amount={order.paid} amountClassName="font-semibold" /></p></div>
                          <div><p>Balance</p><p className="font-semibold text-foreground"><CurrencyAmount amount={order.balance} amountClassName="font-semibold" /></p></div>
                        </div>
                        {(showSettle || showRefund || showSendToLab) ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {showSettle ? <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openSettlement(order)}>Settle Balance</Button> : null}
                            {showRefund ? <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openRefund(order)}>Refund Order</Button> : null}
                            {showSendToLab ? (
                              <Button size="sm" variant="outline" className="h-7 text-xs" disabled={isSendingThis} onClick={() => void handleSendToLab(order)}>
                                {isSendingThis ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <FlaskConical className="w-3 h-3 mr-1" />}
                                Send to Lab
                              </Button>
                            ) : null}
                          </div>
                        ) : null}
                        {sentLabIds.has(order.id) ? (
                          <p className="mt-2 text-[11px] text-emerald-600 font-medium">Lab order created — visible in Lab Tracker.</p>
                        ) : null}
                        {sendLabError && sendingLabId === null && showSendToLab ? (
                          <p className="mt-2 text-[11px] text-red-600">{sendLabError}</p>
                        ) : null}
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: status.bg, color: status.color }}>{status.label}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <DialogFooter><Button variant="outline" size="sm" onClick={onClose}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={settlingOrder !== null} onOpenChange={(nextOpen) => (nextOpen ? undefined : setSettlingOrder(null))}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Settle Balance</DialogTitle>
            <p className="text-xs text-muted-foreground">Collect the remaining balance for {settlingOrder?.orderNumber}</p>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Outstanding</span>
                <span className="font-semibold text-foreground"><CurrencyAmount amount={settlingOrder?.balance ?? 0} amountClassName="font-semibold" /></span>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Payment Method</Label>
              <Select value={settlementMethod} onValueChange={(value) => setSettlementMethod(value as SettlementPaymentMethod)}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="momo">Mobile Money</SelectItem>
                  <SelectItem value="insurance">Insurance</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Amount</Label>
              <NumberInput className="h-9 text-sm" value={settlementAmount} onValueChange={setSettlementAmount} />
            </div>
            {actionError ? <p className="text-xs text-red-600">{actionError}</p> : null}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setSettlingOrder(null)}>Cancel</Button>
            <Button size="sm" onClick={handleSettleBalance} disabled={submitting || !Number(settlementAmount)} style={{ background: "#2d8a9e", color: "white" }}>
              {submitting ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</> : "Capture Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={refundingOrder !== null} onOpenChange={(nextOpen) => (nextOpen ? undefined : setRefundingOrder(null))}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Refund Order</DialogTitle>
            <p className="text-xs text-muted-foreground">Refund the captured payment for {refundingOrder?.orderNumber}</p>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Refund Amount</span>
                <span className="font-semibold text-foreground"><CurrencyAmount amount={refundingOrder?.refundableAmount ?? 0} amountClassName="font-semibold" /></span>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Reason</Label>
              <textarea className="w-full rounded-lg border border-border p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#2d8a9e]" rows={3} value={refundReason} onChange={(event) => setRefundReason(event.target.value)} />
            </div>
            <p className="text-xs text-muted-foreground">This action marks the order as refunded and returns tracked inventory to stock.</p>
            {actionError ? <p className="text-xs text-red-600">{actionError}</p> : null}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setRefundingOrder(null)}>Cancel</Button>
            <Button size="sm" onClick={handleRefund} disabled={submitting || refundReason.trim().length < 3} style={{ background: "#1a4a6e", color: "white" }}>
              {submitting ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Refunding...</> : "Confirm Refund"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import AppLayout from "@/components/AppLayout";
import {
  listLabOrders,
  LAB_STAGES,
} from "#/verticals/optical/lab/server/list-lab-orders";
import type { LabOrderItem } from "#/verticals/optical/lab/server/list-lab-orders";
import { updateLabStage } from "#/verticals/optical/lab/server/lab-mutations";
import {
  FlaskConical,
  Plus,
  Calendar,
  MoreHorizontal,
  AlertCircle,
  CheckCircle2,
  Truck,
  Package,
  Eye,
  ArrowRight,
  Filter,
  Loader2,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Stage = (typeof LAB_STAGES)[number]["key"];

const STAGE_STYLE: Record<Stage, { icon: typeof FlaskConical; color: string; bg: string }> = {
  AWAITING_STOCK: { icon: Package, color: "#64748b", bg: "rgba(100,116,139,0.1)" },
  IN_LAB: { icon: FlaskConical, color: "#2d8a9e", bg: "rgba(45,138,158,0.1)" },
  QUALITY_CHECK: { icon: Eye, color: "#0891b2", bg: "rgba(8,145,178,0.1)" },
  READY_FOR_PICKUP: { icon: CheckCircle2, color: "#22c55e", bg: "rgba(34,197,94,0.1)" },
  REMAKE_IN_PROGRESS: { icon: AlertCircle, color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
  DELIVERED: { icon: Truck, color: "#94a3b8", bg: "rgba(148,163,184,0.1)" },
};

const columns: { id: Stage; label: string; icon: typeof FlaskConical; color: string; bg: string }[] =
  LAB_STAGES.map((stage) => ({ id: stage.key, label: stage.label, ...STAGE_STYLE[stage.key] }));

function formatDue(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { day: "numeric", month: "short" });
}

const priorityStyles = {
  urgent: { bg: "rgba(239,68,68,0.1)", text: "#dc2626", label: "URGENT" },
  rush: { bg: "rgba(245,158,11,0.1)", text: "#d97706", label: "RUSH" },
  normal: { bg: "rgba(34,197,94,0.08)", text: "#16a34a", label: "NORMAL" },
};

// ── New Lab Order Modal ────────────────────────────────────
function NewLabOrderModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    patient: "", frame: "", lensType: "", priority: "normal",
    technician: "", dueDate: "", notes: "",
  });

  const handleSave = async () => {
    setSaving(true);
    await new Promise(r => setTimeout(r, 1200));
    setSaving(false);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Add New Lab Order</DialogTitle>
          <p className="text-xs text-muted-foreground">Create a new optical lab order</p>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Patient Name</Label>
            <Input placeholder="e.g. Uwimana Claudette" className="h-9 text-sm" value={form.patient}
              onChange={e => setForm({ ...form, patient: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Frame</Label>
            <Input placeholder="e.g. Ray-Ban RB3025" className="h-9 text-sm" value={form.frame}
              onChange={e => setForm({ ...form, frame: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Lens Type</Label>
            <Input placeholder="e.g. Single Vision Zeiss" className="h-9 text-sm" value={form.lensType}
              onChange={e => setForm({ ...form, lensType: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Priority</Label>
            <Select value={form.priority} onValueChange={v => setForm({ ...form, priority: v })}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="normal" className="text-sm">Normal</SelectItem>
                <SelectItem value="rush" className="text-sm">Rush</SelectItem>
                <SelectItem value="urgent" className="text-sm">Urgent</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Lab Technician</Label>
            <Select value={form.technician} onValueChange={v => setForm({ ...form, technician: v })}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select technician" /></SelectTrigger>
              <SelectContent>
                {["Alexis T.", "Marie R.", "Jean K.", "Sara M.", "Patrick N."].map(t => (
                  <SelectItem key={t} value={t} className="text-sm">{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Due Date</Label>
            <Input type="date" className="h-9 text-sm" value={form.dueDate}
              onChange={e => setForm({ ...form, dueDate: e.target.value })} />
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Notes (Optional)</Label>
            <textarea
              className="w-full rounded-lg border border-border p-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#2d8a9e]"
              rows={2}
              placeholder="e.g. Anti-reflective coating, Check PD..."
              value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving}
            style={{ background: "#2d8a9e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</>
              : <><Plus className="w-3 h-3 mr-1" /> Add Order</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function LabCard({ order, onMove }: { order: LabOrderItem; onMove: (id: string, stage: Stage) => void }) {
  const p = priorityStyles[order.priority];

  return (
    <div className="bg-white rounded-xl border border-border p-3 shadow-sm hover:shadow-sm transition-all group">
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span
            className="text-xs font-bold px-1.5 py-0.5 rounded-md"
            style={{ background: "rgba(45,138,158,0.1)", color: "#1a4a6e" }}
          >
            {order.orderRef}
          </span>
          <span
            className="text-[10px] font-bold px-1.5 py-0.5 rounded-md uppercase"
            style={{ background: p.bg, color: p.text }}
          >
            {p.label}
          </span>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity">
              <MoreHorizontal className="w-3.5 h-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuSeparator />
            <p className="text-xs font-semibold text-muted-foreground px-2 py-1">Move to Stage</p>
            {columns
              .filter((c) => c.id !== order.status)
              .map((c) => (
                <DropdownMenuItem
                  key={c.id}
                  className="text-xs"
                  onClick={() => onMove(order.id, c.id)}
                >
                  <ArrowRight className="w-3 h-3 mr-2" />
                  {c.label}
                </DropdownMenuItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex items-center gap-2 mb-2">
        <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "rgba(26,74,110,0.12)" }}>
          <User className="w-3 h-3" style={{ color: "#1a4a6e" }} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-foreground truncate">{order.patient}</p>
          <p className="text-[10px] text-muted-foreground truncate">{order.orderRef}</p>
        </div>
      </div>

      <div className="space-y-1 mb-2">
        <p className="text-xs text-foreground font-medium truncate">{order.frame}</p>
        <p className="text-[10px] text-muted-foreground truncate">{order.lensType}</p>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-border">
        <div className="flex items-center gap-1">
          <Calendar className="w-3 h-3 text-muted-foreground" />
          <span className="text-[10px] text-muted-foreground">{formatDue(order.dueDate)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {order.daysLeft !== null && (
            <span
              className="text-[10px] font-semibold"
              style={{
                color: order.daysLeft < 0 ? "#94a3b8" : order.daysLeft === 0 ? "#ef4444" : order.daysLeft === 1 ? "#f59e0b" : "#64748b",
              }}
            >
              {order.daysLeft < 0 ? "Overdue" : order.daysLeft === 0 ? "Due Today!" : `${order.daysLeft} days`}
            </span>
          )}
          {order.technician && (
            <div
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
              style={{ background: "rgba(45,138,158,0.1)", color: "#2d8a9e" }}
            >
              {order.technician}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LabTracker() {
  const [newLabOrderOpen, setNewLabOrderOpen] = useState(false);
  const [orders, setOrders] = useState<LabOrderItem[]>([]);

  const queryClient = useQueryClient();
  const { data: fetched = [], isPending } = useQuery({
    queryKey: ["lab-orders"],
    queryFn: () => listLabOrders(),
  });

  useEffect(() => {
    setOrders(fetched);
  }, [fetched]);

  const moveOrder = (id: string, newStage: Stage) => {
    // Optimistic local update, then persist + refetch.
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status: newStage } : o)));
    void updateLabStage({ data: { id, status: newStage } }).then(() =>
      queryClient.invalidateQueries({ queryKey: ["lab-orders"] }),
    );
  };

  const totals = columns.reduce((acc, col) => {
    acc[col.id] = orders.filter((o) => o.status === col.id).length;
    return acc;
  }, {} as Record<Stage, number>);

  return (
    <AppLayout title="Lab Tracker" subtitle="Optical lab work-order pipeline — Kanban">
      {/* Summary bar */}
      <div className="flex items-center gap-4 mb-4 overflow-x-auto pb-1">
        {columns.map((col) => {
          const Icon = col.icon;
          return (
            <div
              key={col.id}
              className="flex items-center gap-2 px-3 py-2 rounded-xl flex-shrink-0"
              style={{ background: col.bg, border: `1px solid ${col.color}22` }}
            >
              <Icon className="w-3.5 h-3.5" style={{ color: col.color }} />
              <span className="text-xs font-semibold" style={{ color: col.color }}>
                {col.label}
              </span>
              <span
                className="text-xs font-bold px-1.5 py-0.5 rounded-full"
                style={{ background: col.color + "22", color: col.color }}
              >
                {totals[col.id]}
              </span>
            </div>
          );
        })}

        <div className="ml-auto flex gap-2 flex-shrink-0">
          <Button variant="outline" size="sm" className="h-8 text-xs">
            <Filter className="w-3 h-3 mr-1" /> Filter
          </Button>
          <Button size="sm" className="h-8 text-xs" style={{ background: "#2d8a9e", color: "white" }}
            onClick={() => setNewLabOrderOpen(true)}>
            <Plus className="w-3 h-3 mr-1" /> New Lab Order
          </Button>
        </div>
      </div>

      {/* Kanban Board */}
      {isPending ? (
        <div className="py-20 text-center text-sm text-muted-foreground">Loading lab orders…</div>
      ) : orders.length === 0 ? (
        <div className="py-20 flex flex-col items-center text-center">
          <FlaskConical className="w-10 h-10 text-muted-foreground/40 mb-3" />
          <p className="text-base font-semibold text-foreground">No lab orders yet</p>
          <p className="text-sm text-muted-foreground">Made-to-order sales will create lab work items here.</p>
        </div>
      ) : (
      <div className="flex gap-3 overflow-x-auto pb-4" style={{ minHeight: "calc(100vh - 280px)" }}>
        {columns.map((col) => {
          const Icon = col.icon;
          const colOrders = orders.filter((o) => o.status === col.id);

          return (
            <div
              key={col.id}
              className="flex-shrink-0 w-64 xl:w-72 flex flex-col"
            >
              {/* Column header */}
              <div
                className="flex items-center gap-2 px-3 py-2.5 rounded-t-xl"
                style={{ background: col.bg, border: `1px solid ${col.color}22`, borderBottom: "none" }}
              >
                <div
                  className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: col.color + "22" }}
                >
                  <Icon className="w-3.5 h-3.5" style={{ color: col.color }} />
                </div>
                <span className="text-xs font-bold" style={{ color: col.color }}>
                  {col.label}
                </span>
                <span
                  className="ml-auto text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center"
                  style={{ background: col.color, color: "white" }}
                >
                  {totals[col.id]}
                </span>
              </div>

              {/* Cards */}
              <div
                className="flex-1 rounded-b-xl p-2 space-y-2 overflow-y-auto"
                style={{
                  background: "#f8fafc",
                  border: `1px solid ${col.color}22`,
                  borderTop: "none",
                  minHeight: "400px",
                }}
              >
                {colOrders.map((order) => (
                  <LabCard key={order.id} order={order} onMove={moveOrder} />
                ))}

                {colOrders.length === 0 && (
                  <div className="py-8 text-center text-xs text-muted-foreground opacity-60">
                    <FlaskConical className="w-6 h-6 mx-auto mb-2 opacity-30" />
                    No orders here
                  </div>
                )}

                {col.id !== "DELIVERED" && (
                  <button
                    onClick={() => setNewLabOrderOpen(true)}
                    className="w-full py-2 text-xs rounded-lg border border-dashed border-border text-muted-foreground hover:text-foreground hover:border-[#2d8a9e] transition-colors flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add order
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Modals */}
      <NewLabOrderModal open={newLabOrderOpen} onClose={() => setNewLabOrderOpen(false)} />
    </AppLayout>
  );
}

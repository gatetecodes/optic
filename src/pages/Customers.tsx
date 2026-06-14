import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import AppLayout from "@/components/AppLayout";
import {
  listCustomers,
  getCustomerDetail,
} from "#/platform/customers/server/list-customers";
import type {
  CustomerListItem,
  CustomerOrderRow,
} from "#/platform/customers/server/list-customers";
import {
  createCustomer,
  updateCustomer,
  addCustomerNote,
} from "#/platform/customers/server/customer-mutations";
import { refundOrder, settleOrderBalance } from "#/platform/sales/server/checkout";
import {
  Search,
  Plus,
  User,
  Phone,
  Mail,
  Calendar,
  Star,
  Eye,
  FileText,
  Edit2,
  Save,
  Users,
  Printer,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DateOfBirthPicker } from "@/components/ui/date-of-birth-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneInput as PhoneNumberInput } from "@/components/ui/phone-input";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { cn } from "@/lib/utils";

export interface Patient {
  id: string;
  code: string;
  name: string;
  initials: string;
  email: string;
  phone: string;
  tier: string;
  district: string;
  lastVisit: string;
  age: string;
  dob: string;
  nid: string;
  avatar?: string;
}

const EMPTY_RX = {
  od_sph: "", od_cyl: "", od_axis: "", od_add: "",
  os_sph: "", os_cyl: "", os_axis: "", os_add: "",
  pd: "",
};

const EMPTY_PATIENT_FORM = {
  firstName: "",
  lastName: "",
  dob: "",
  phone: "",
  email: "",
  district: "",
  nid: "",
  tier: "Silver",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

function formatDateOfBirth(value: string | null | undefined): string {
  if (!value) return "—";

  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return "—";

  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function calculateAge(value: string | null | undefined): string {
  if (!value) return "—";

  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return "—";

  const today = new Date();
  let age = today.getFullYear() - year;
  const hasHadBirthday =
    today.getMonth() > month - 1 ||
    (today.getMonth() === month - 1 && today.getDate() >= day);

  if (!hasHadBirthday) age -= 1;

  return age >= 0 ? `${age} yrs` : "—";
}

function toPatient(c: CustomerListItem): Patient {
  return {
    id: c.id,
    code: c.code ?? "—",
    name: c.name,
    initials: c.initials,
    email: c.email ?? "—",
    phone: c.phone ?? "—",
    tier: c.tier ?? "Silver",
    district: c.district ?? "—",
    lastVisit: formatDate(c.lastVisit),
    age: calculateAge(c.dob),
    dob: c.dob ?? "—",
    nid: "—",
  };
}

const tierColors = {
  Platinum: { bg: "rgba(139,92,246,0.1)", text: "#7c3aed", border: "rgba(139,92,246,0.3)" },
  Gold: { bg: "rgba(245,158,11,0.1)", text: "#d97706", border: "rgba(245,158,11,0.3)" },
  Silver: { bg: "rgba(148,163,184,0.1)", text: "#64748b", border: "rgba(148,163,184,0.3)" },
} as const;

function getTierColor(tier: string) {
  return Object.prototype.hasOwnProperty.call(tierColors, tier)
    ? tierColors[tier as keyof typeof tierColors]
    : tierColors.Silver;
}

const RxField = ({
  label,
  value,
  onChange,
  editing,
  warning,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  editing: boolean;
  warning?: boolean;
}) => (
  <div className="flex flex-col gap-1">
    <label className="text-xs font-bold text-center" style={{ color: "#64748b" }}>
      {label}
    </label>
    {editing ? (
      <input
        className={cn(
          "w-full h-9 text-center text-sm font-semibold rounded-lg border-2 transition-colors focus:outline-none",
          warning ? "border-amber-400" : "focus:border-[#2d8a9e]"
        )}
        style={{
          borderColor: warning ? "#f59e0b" : "#e2e8f0",
          color: "#0c2340",
          background: "white",
        }}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
      />
    ) : (
      <div
        className={cn(
          "w-full h-9 flex items-center justify-center text-sm font-semibold rounded-lg border-2",
          warning ? "bg-amber-50" : "bg-slate-50"
        )}
        style={{
          borderColor: warning ? "#f59e0b" : "#e2e8f0",
          color: "#0c2340",
        }}
      >
        {value || "—"}
      </div>
    )}
  </div>
);

// ── New Patient Modal ──────────────────────────────────────
function NewPatientModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_PATIENT_FORM);

  const handleClose = () => {
    if (!saving) {
      setForm(EMPTY_PATIENT_FORM);
      setError(null);
    }
    onClose();
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await createCustomer({
        data: {
          firstName: form.firstName,
          lastName: form.lastName,
          dob: form.dob,
          phone: form.phone,
          email: form.email,
          district: form.district,
          nid: form.nid,
          tier: form.tier,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
      setForm(EMPTY_PATIENT_FORM);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add patient.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => (!nextOpen ? handleClose() : undefined)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'Sora, sans-serif' }}>
            Add New Patient
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Register a new patient in the system
          </p>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="space-y-1">
            <Label className="text-xs font-semibold">First Name</Label>
            <Input
              placeholder="Claudette"
              className="h-9 text-sm"
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Last Name</Label>
            <Input
              placeholder="Uwimana"
              className="h-9 text-sm"
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Date of Birth</Label>
            <DateOfBirthPicker
              className="w-full"
              value={form.dob}
              onChange={(value) => setForm({ ...form, dob: value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">National ID (NID)</Label>
            <Input
              placeholder="1199080012345678"
              className="h-9 text-sm"
              value={form.nid}
              onChange={(e) => setForm({ ...form, nid: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Phone</Label>
            <PhoneNumberInput
              placeholder="788 000 000"
              className="h-9"
              value={form.phone}
              onChange={(value) => setForm({ ...form, phone: value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Email</Label>
            <Input
              placeholder="name@email.rw"
              type="email"
              className="h-9 text-sm"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">District</Label>
            <Select
              value={form.district}
              onValueChange={(v) => setForm({ ...form, district: v })}
            >
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder="Select a district" />
              </SelectTrigger>
              <SelectContent>
                {[
                  'Gasabo',
                  'Kicukiro',
                  'Nyarugenge',
                  'Huye',
                  'Musanze',
                  'Rubavu',
                  'Muhanga',
                  'Nyagatare',
                  'Rwamagana',
                  'Kamonyi',
                ].map((d) => (
                  <SelectItem key={d} value={d} className="text-sm">
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Customer Tier</Label>
            <Select
              value={form.tier}
              onValueChange={(v) => setForm({ ...form, tier: v })}
            >
              <SelectTrigger className="h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Silver" className="text-sm">
                  Silver
                </SelectItem>
                <SelectItem value="Gold" className="text-sm">
                  Gold
                </SelectItem>
                <SelectItem value="Platinum" className="text-sm">
                  Platinum
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {error && <p className="text-xs text-red-600 px-1">{error}</p>}
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving || !form.firstName || !form.lastName}
            style={{ background: '#2d8a9e', color: 'white' }}
          >
            {saving ? (
              <>
                <Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...
              </>
            ) : (
              <>
                <Plus className="w-3 h-3 mr-1" /> Add Patient
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Edit Patient Modal ─────────────────────────────────────
function EditPatientModal({ open, onClose, patient }: { open: boolean; onClose: () => void; patient: Patient }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: patient.name,
    dob: patient.dob === "—" ? "" : patient.dob,
    phone: patient.phone === "—" ? "" : patient.phone,
    email: patient.email === "—" ? "" : patient.email,
    district: patient.district, nid: patient.nid, tier: patient.tier,
  });

  useEffect(() => {
    setForm({
      name: patient.name,
      dob: patient.dob === "—" ? "" : patient.dob,
      phone: patient.phone === "—" ? "" : patient.phone,
      email: patient.email === "—" ? "" : patient.email,
      district: patient.district,
      nid: patient.nid,
      tier: patient.tier,
    });
    setError(null);
    setSaving(false);
  }, [patient, open]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await updateCustomer({
        data: {
          id: patient.id,
          name: form.name,
          dob: form.dob,
          phone: form.phone,
          email: form.email,
          district: form.district === "—" ? "" : form.district,
          tier: form.tier,
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["customers"] }),
        queryClient.invalidateQueries({ queryKey: ["customer", patient.id] }),
      ]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Edit Patient Details</DialogTitle>
          <p className="text-xs text-muted-foreground">Update patient profile information</p>
        </DialogHeader>
        <div className="flex items-center gap-3 p-3 rounded-xl mb-1" style={{ background: "rgba(45,138,158,0.07)" }}>
          <Avatar className="w-10 h-10">
            <AvatarImage src={patient.avatar} />
            <AvatarFallback style={{ background: "#1a4a6e", color: "white" }} className="text-sm">{patient.initials}</AvatarFallback>
          </Avatar>
          <div>
            <p className="text-sm font-semibold">{patient.name}</p>
            <p className="text-xs text-muted-foreground">Patient ID: {patient.code}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 py-1">
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Full Name</Label>
            <Input className="h-9 text-sm" value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Date of Birth</Label>
            <DateOfBirthPicker
              className="w-full"
              value={form.dob}
              onChange={(value) => setForm({ ...form, dob: value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Phone</Label>
            <PhoneNumberInput
              className="h-9"
              value={form.phone}
              onChange={(value) => setForm({ ...form, phone: value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Email</Label>
            <Input className="h-9 text-sm" type="email" value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">District</Label>
            <Select value={form.district} onValueChange={v => setForm({ ...form, district: v })}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["Gasabo", "Kicukiro", "Nyarugenge", "Huye", "Musanze", "Rubavu", "Muhanga", "Nyagatare", "Rwamagana", "Kamonyi"].map(d => (
                  <SelectItem key={d} value={d} className="text-sm">{d}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Tier</Label>
            <Select value={form.tier} onValueChange={v => setForm({ ...form, tier: v })}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Silver" className="text-sm">Silver</SelectItem>
                <SelectItem value="Gold" className="text-sm">Gold</SelectItem>
                <SelectItem value="Platinum" className="text-sm">Platinum</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {error && <p className="text-xs text-red-600 px-1">{error}</p>}
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving}
            style={{ background: "#1a4a6e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</>
              : <><Save className="w-3 h-3 mr-1" /> Save Details</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Add Note Modal ─────────────────────────────────────────
function AddNoteModal({ open, onClose, customerId }: { open: boolean; onClose: () => void; customerId: string | undefined }) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!customerId || !note.trim()) return;
    setSaving(true);
    try {
      await addCustomerNote({ data: { customerId, note: note.trim() } });
      await queryClient.invalidateQueries({ queryKey: ["customer", customerId] });
      setNote("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Add Note</DialogTitle>
          <p className="text-xs text-muted-foreground">Add a clinical note for this patient</p>
        </DialogHeader>
        <div className="space-y-2 py-1">
          <Label className="text-xs font-semibold">Note</Label>
          <textarea
            className="w-full rounded-lg border border-border p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#2d8a9e]"
            rows={4}
            placeholder="Write a clinical note here..."
            value={note}
            onChange={e => setNote(e.target.value)}
          />
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving || !note.trim()}
            style={{ background: "#2d8a9e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</>
              : <><Plus className="w-3 h-3 mr-1" /> Add</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── View Orders Modal ──────────────────────────────────────
const ORDER_STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  READY: { bg: "rgba(34,197,94,0.1)", color: "#16a34a", label: "Ready" },
  COLLECTED: { bg: "rgba(148,163,184,0.1)", color: "#64748b", label: "Collected" },
  IN_FULFILLMENT: { bg: "rgba(245,158,11,0.1)", color: "#d97706", label: "In Fulfillment" },
  CONFIRMED: { bg: "rgba(45,138,158,0.1)", color: "#2d8a9e", label: "Confirmed" },
  DRAFT: { bg: "rgba(148,163,184,0.1)", color: "#64748b", label: "Draft" },
  REFUNDED: { bg: "rgba(239,68,68,0.1)", color: "#dc2626", label: "Refunded" },
};

type SettlementPaymentMethod = "cash" | "card" | "insurance" | "momo";

function ViewOrdersModal({
  open,
  onClose,
  patient,
  orders,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  patient: Patient;
  orders: CustomerOrderRow[];
  onChanged: () => Promise<void>;
}) {
  const [settlingOrder, setSettlingOrder] = useState<CustomerOrderRow | null>(null);
  const [refundingOrder, setRefundingOrder] = useState<CustomerOrderRow | null>(null);
  const [settlementAmount, setSettlementAmount] = useState("");
  const [settlementMethod, setSettlementMethod] = useState<SettlementPaymentMethod>("cash");
  const [refundReason, setRefundReason] = useState("Customer requested reversal");
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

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
              orders.map((o) => {
                const s = ORDER_STATUS_STYLE[o.status] ?? { bg: "rgba(148,163,184,0.1)", color: "#64748b", label: o.status };
                const showSettle = o.balance > 0 && o.status !== "REFUNDED" && o.status !== "DRAFT" && o.status !== "CANCELLED";
                const showRefund = o.refundableAmount > 0 && o.status !== "REFUNDED" && o.status !== "DRAFT" && o.status !== "CANCELLED";

                return (
                  <div key={o.id} className="rounded-xl border border-border p-3 hover:bg-muted/30 transition-colors">
                    <div className="flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-xs font-bold" style={{ color: "#2d8a9e" }}>{o.orderNumber}</span>
                          <span className="text-xs text-muted-foreground">· {formatDate(o.date)}</span>
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                          <div>
                            <p>Total</p>
                            <p className="font-semibold text-foreground">RWF {o.total.toLocaleString()}</p>
                          </div>
                          <div>
                            <p>Paid</p>
                            <p className="font-semibold text-foreground">RWF {o.paid.toLocaleString()}</p>
                          </div>
                          <div>
                            <p>Balance</p>
                            <p className="font-semibold text-foreground">RWF {o.balance.toLocaleString()}</p>
                          </div>
                        </div>
                        {(showSettle || showRefund) && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {showSettle && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                onClick={() => openSettlement(o)}
                              >
                                Settle Balance
                              </Button>
                            )}
                            {showRefund && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                onClick={() => openRefund(o)}
                              >
                                Refund Order
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: s.bg, color: s.color }}>{s.label}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!settlingOrder} onOpenChange={(nextOpen) => (!nextOpen ? setSettlingOrder(null) : undefined)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Settle Balance</DialogTitle>
            <p className="text-xs text-muted-foreground">
              Collect the remaining balance for {settlingOrder?.orderNumber}
            </p>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Outstanding</span>
                <span className="font-semibold text-foreground">RWF {settlingOrder?.balance.toLocaleString() ?? "0"}</span>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Payment Method</Label>
              <Select value={settlementMethod} onValueChange={(value) => setSettlementMethod(value as SettlementPaymentMethod)}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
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
              <Input
                type="number"
                className="h-9 text-sm"
                value={settlementAmount}
                onChange={(e) => setSettlementAmount(e.target.value)}
              />
            </div>
            {actionError && <p className="text-xs text-red-600">{actionError}</p>}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setSettlingOrder(null)}>Cancel</Button>
            <Button size="sm" onClick={handleSettleBalance} disabled={submitting || !Number(settlementAmount)}
              style={{ background: "#2d8a9e", color: "white" }}>
              {submitting ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</> : "Capture Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!refundingOrder} onOpenChange={(nextOpen) => (!nextOpen ? setRefundingOrder(null) : undefined)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Refund Order</DialogTitle>
            <p className="text-xs text-muted-foreground">
              Refund the captured payment for {refundingOrder?.orderNumber}
            </p>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Refund Amount</span>
                <span className="font-semibold text-foreground">RWF {refundingOrder?.refundableAmount.toLocaleString() ?? "0"}</span>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Reason</Label>
              <textarea
                className="w-full rounded-lg border border-border p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#2d8a9e]"
                rows={3}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              This action marks the order as refunded and returns tracked inventory to stock.
            </p>
            {actionError && <p className="text-xs text-red-600">{actionError}</p>}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setRefundingOrder(null)}>Cancel</Button>
            <Button size="sm" onClick={handleRefund} disabled={submitting || refundReason.trim().length < 3}
              style={{ background: "#1a4a6e", color: "white" }}>
              {submitting ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Refunding...</> : "Confirm Refund"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function Customers() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingRx, setEditingRx] = useState(false);
  const [rx, setRx] = useState(EMPTY_RX);

  const [newPatientOpen, setNewPatientOpen] = useState(false);
  const [editPatientOpen, setEditPatientOpen] = useState(false);
  const [addNoteOpen, setAddNoteOpen] = useState(false);
  const [viewOrdersOpen, setViewOrdersOpen] = useState(false);

  const { data: customers = [], isPending } = useQuery({
    queryKey: ["customers"],
    queryFn: () => listCustomers(),
  });

  const patients = customers.map(toPatient);
  const filtered = patients.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.email.toLowerCase().includes(search.toLowerCase()),
  );
  const selectedPatient = patients.find((p) => p.id === selectedId) ?? patients.at(0);

  const { data: detail } = useQuery({
    queryKey: ["customer", selectedPatient?.id ?? null],
    queryFn: () => getCustomerDetail({ data: { customerId: selectedPatient!.id } }),
    enabled: !!selectedPatient,
  });

  const prescriptions = detail?.prescriptions ?? [];
  const customerOrders = detail?.orders ?? [];
  const customerNotes = detail?.notes ?? [];

  useEffect(() => {
    const active = prescriptions.at(0);
    setRx(
      active
        ? {
            od_sph: active.od_sph, od_cyl: active.od_cyl, od_axis: active.od_axis, od_add: active.add,
            os_sph: active.os_sph, os_cyl: active.os_cyl, os_axis: active.os_axis, os_add: active.add,
            pd: active.pd,
          }
        : EMPTY_RX,
    );
  }, [prescriptions]);

  const tier = getTierColor(selectedPatient?.tier ?? "Silver");

  return (
    <AppLayout title="Patients & Customers" subtitle="Manage patient records and eyewear prescriptions">
      <div className="flex flex-col xl:flex-row gap-4 h-full">
        {/* Patient List */}
        <div className="w-full xl:w-72 flex-shrink-0">
          <Card className="shadow-sm h-full">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between mb-3">
                <CardTitle className="text-sm font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
                  All Patients
                </CardTitle>
                <Button size="sm" className="h-7 text-xs" style={{ background: "#2d8a9e", color: "white" }}
                  onClick={() => setNewPatientOpen(true)}>
                  <Plus className="w-3 h-3 mr-1" /> New
                </Button>
              </div>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search patient..."
                  className="pl-8 h-8 text-xs"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </CardHeader>
            <CardContent className="pt-0 px-2 space-y-1">
              {isPending ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Loading patients…</p>
              ) : filtered.length === 0 ? (
                <div className="py-10 flex flex-col items-center text-center">
                  <Users className="w-8 h-8 text-muted-foreground/50 mb-2" />
                  <p className="text-sm font-medium text-foreground">{patients.length === 0 ? "No patients yet" : "No matches"}</p>
                  <p className="text-xs text-muted-foreground">{patients.length === 0 ? "Add your first patient to get started." : "Try a different search."}</p>
                </div>
              ) : (
                filtered.map((p) => {
                const t = getTierColor(p.tier);
                const active = selectedPatient?.id === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-left",
                      active ? "shadow-sm" : "hover:bg-muted"
                    )}
                    style={active ? { background: "rgba(45,138,158,0.08)", border: "1.5px solid rgba(45,138,158,0.3)" } : {}}
                  >
                    <Avatar className="w-8 h-8 flex-shrink-0">
                      <AvatarImage src={p.avatar} />
                      <AvatarFallback style={{ background: "#1a4a6e", color: "white" }} className="text-xs">
                        {p.initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.code} · {p.district}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: t.bg, color: t.text }}
                      >
                        {p.tier}
                      </span>
                    </div>
                  </button>
                );
              })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Patient Detail */}
        <div className="flex-1 min-w-0 space-y-4">
          {!selectedPatient ? (
            <Card className="shadow-sm">
              <CardContent className="py-20 flex flex-col items-center justify-center text-center">
                <User className="w-10 h-10 text-muted-foreground/40 mb-3" />
                <p className="text-base font-semibold text-foreground">No patient selected</p>
                <p className="text-sm text-muted-foreground">Select a patient from the list to view their profile.</p>
              </CardContent>
            </Card>
          ) : (
          <>
          {/* Header card */}
          <Card className="shadow-sm">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <Avatar className="w-14 h-14 flex-shrink-0">
                  <AvatarImage src={selectedPatient.avatar} />
                  <AvatarFallback style={{ background: "#1a4a6e", color: "white" }} className="text-xl">
                    {selectedPatient.initials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h2
                      className="text-xl font-bold text-foreground"
                      style={{ fontFamily: "Sora, sans-serif" }}
                    >
                      {selectedPatient.name}
                    </h2>
                    <span
                      className="text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1"
                      style={{ background: tier.bg, color: tier.text, border: `1px solid ${tier.border}` }}
                    >
                      <Star className="w-3 h-3" />
                      {selectedPatient.tier} Member
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" /> {selectedPatient.code}
                    </span>
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {selectedPatient.phone}
                    </span>
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3" /> {selectedPatient.email}
                    </span>
                    {selectedPatient.dob !== "—" ? (
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> DOB: {formatDateOfBirth(selectedPatient.dob)}{selectedPatient.age !== "—" ? ` · ${selectedPatient.age}` : ""}
                      </span>
                    ) : null}
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Last visit: {selectedPatient.lastVisit}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <Button variant="outline" size="sm" className="h-8 text-xs"
                    onClick={() => setViewOrdersOpen(true)}>
                    <Eye className="w-3 h-3 mr-1" /> View Orders
                  </Button>
                  <Button size="sm" className="h-8 text-xs" style={{ background: "#1a4a6e", color: "white" }}
                    onClick={() => setEditPatientOpen(true)}>
                    <Edit2 className="w-3 h-3 mr-1" /> Edit Profile
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Prescription Engine */}
            <div className="lg:col-span-2">
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-sm font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
                        Eyewear Prescription
                      </CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5">Current active prescription</p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="h-7 text-xs">
                        <Printer className="w-3 h-3 mr-1" /> Print
                      </Button>
                      <Button
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => setEditingRx(!editingRx)}
                        style={editingRx ? { background: "#22c55e", color: "white" } : { background: "#2d8a9e", color: "white" }}
                      >
                        {editingRx ? (
                          <><Save className="w-3 h-3 mr-1" /> Save Rx</>
                        ) : (
                          <><Edit2 className="w-3 h-3 mr-1" /> Edit Rx</>
                        )}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: "#e2e8f0" }}>
                    {/* Header row */}
                    <div className="grid grid-cols-6 gap-0 text-xs font-bold text-center py-2 px-3" style={{ background: "#f8fafc" }}>
                      <div />
                      <div style={{ color: "#2d8a9e" }}>SPH</div>
                      <div style={{ color: "#2d8a9e" }}>CYL</div>
                      <div style={{ color: "#2d8a9e" }}>AXIS</div>
                      <div style={{ color: "#2d8a9e" }}>ADD</div>
                      <div style={{ color: "#2d8a9e" }}>PD</div>
                    </div>
                    <Separator />

                    {/* OD Row */}
                    <div className="grid grid-cols-6 gap-2 items-center p-3" style={{ background: "rgba(45,138,158,0.03)" }}>
                      <div>
                        <span
                          className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg"
                          style={{ background: "rgba(45,138,158,0.12)", color: "#1a4a6e" }}
                        >
                          OD
                          <span className="hidden sm:inline font-normal text-muted-foreground">(R)</span>
                        </span>
                      </div>
                      <RxField label="" value={rx.od_sph} onChange={(v) => setRx({ ...rx, od_sph: v })} editing={editingRx} />
                      <RxField label="" value={rx.od_cyl} onChange={(v) => setRx({ ...rx, od_cyl: v })} editing={editingRx} warning={parseFloat(rx.od_cyl) < -3} />
                      <RxField label="" value={rx.od_axis} onChange={(v) => setRx({ ...rx, od_axis: v })} editing={editingRx} />
                      <RxField label="" value={rx.od_add} onChange={(v) => setRx({ ...rx, od_add: v })} editing={editingRx} />
                      <RxField label="" value={rx.pd} onChange={(v) => setRx({ ...rx, pd: v })} editing={editingRx} />
                    </div>
                    <Separator />

                    {/* OS Row */}
                    <div className="grid grid-cols-6 gap-2 items-center p-3">
                      <div>
                        <span
                          className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg"
                          style={{ background: "rgba(92,189,185,0.12)", color: "#1a4a6e" }}
                        >
                          OS
                          <span className="hidden sm:inline font-normal text-muted-foreground">(L)</span>
                        </span>
                      </div>
                      <RxField label="" value={rx.os_sph} onChange={(v) => setRx({ ...rx, os_sph: v })} editing={editingRx} />
                      <RxField label="" value={rx.os_cyl} onChange={(v) => setRx({ ...rx, os_cyl: v })} editing={editingRx} />
                      <RxField label="" value={rx.os_axis} onChange={(v) => setRx({ ...rx, os_axis: v })} editing={editingRx} />
                      <RxField label="" value={rx.os_add} onChange={(v) => setRx({ ...rx, os_add: v })} editing={editingRx} />
                      <RxField label="" value={rx.pd} onChange={(v) => setRx({ ...rx, pd: v })} editing={editingRx} />
                    </div>
                  </div>

                  {parseFloat(rx.od_cyl) < -3 && (
                    <div className="mt-2 flex items-center gap-2 p-2 rounded-lg bg-amber-50 border border-amber-200">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                      <span className="text-xs text-amber-700 font-medium">
                        The CYL value is unusually high. Please double-check before saving.
                      </span>
                    </div>
                  )}

                  {/* Rx History */}
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">Prescription History</p>
                    <div className="space-y-2">
                      {prescriptions.length === 0 ? (
                        <p className="py-4 text-center text-xs text-muted-foreground">No prescriptions on file yet.</p>
                      ) : (
                      prescriptions.map((rxItem, i) => (
                        <div
                          key={rxItem.id}
                          className={cn(
                            "flex items-center gap-3 p-2.5 rounded-lg text-xs cursor-pointer hover:bg-muted transition-colors",
                            i === 0 ? "bg-blue-50 border border-blue-100" : ""
                          )}
                        >
                          <div>
                            <p className="font-semibold text-foreground">{formatDate(rxItem.date)}</p>
                            <p className="text-muted-foreground">Version {rxItem.version}</p>
                          </div>
                          <div className="flex-1 grid grid-cols-4 gap-2 text-center">
                            <div>
                              <p className="text-muted-foreground">OD SPH</p>
                              <p className="font-semibold">{rxItem.od_sph}</p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">OS SPH</p>
                              <p className="font-semibold">{rxItem.os_sph}</p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">ADD</p>
                              <p className="font-semibold">{rxItem.add}</p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">PD</p>
                              <p className="font-semibold">{rxItem.pd}</p>
                            </div>
                          </div>
                          {i === 0 && (
                            <Badge className="text-[10px] flex-shrink-0" style={{ background: "#2d8a9e", color: "white", border: "none" }}>
                              Active
                            </Badge>
                          )}
                        </div>
                      ))
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Family Link */}
            <div className="space-y-4">
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2" style={{ fontFamily: "Sora, sans-serif" }}>
                    <Users className="w-4 h-4" style={{ color: "#2d8a9e" }} />
                    Family
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-2">
                  <p className="py-4 text-center text-xs text-muted-foreground">No linked family members.</p>
                  <button
                    className="w-full flex items-center gap-2 py-2 text-xs font-medium rounded-lg hover:bg-muted transition-colors"
                    style={{ color: "#2d8a9e" }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add family member
                  </button>
                </CardContent>
              </Card>

              {/* Notes */}
              <Card className="shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2" style={{ fontFamily: "Sora, sans-serif" }}>
                    <FileText className="w-4 h-4" style={{ color: "#2d8a9e" }} />
                    Clinical Notes
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-2">
                    {customerNotes.length === 0 ? (
                      <p className="py-4 text-center text-xs text-muted-foreground">No clinical notes yet.</p>
                    ) : (
                      customerNotes.map((n) => (
                        <div key={n.id} className="p-2.5 rounded-lg bg-muted/50 border border-border">
                          <p className="text-[10px] text-muted-foreground font-semibold mb-1">{formatDate(n.date)}</p>
                          <p className="text-xs text-foreground">{n.text}</p>
                        </div>
                      ))
                    )}
                    <Button variant="ghost" size="sm" className="w-full h-7 text-xs" style={{ color: "#2d8a9e" }}
                      onClick={() => setAddNoteOpen(true)}>
                      <Plus className="w-3 h-3 mr-1" /> Add Note
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
          </>
          )}
        </div>
      </div>

      {/* Modals */}
      <NewPatientModal open={newPatientOpen} onClose={() => setNewPatientOpen(false)} />
      {selectedPatient && (
        <>
          <EditPatientModal key={selectedPatient.id} open={editPatientOpen} onClose={() => setEditPatientOpen(false)} patient={selectedPatient} />
          <ViewOrdersModal
            open={viewOrdersOpen}
            onClose={() => setViewOrdersOpen(false)}
            patient={selectedPatient}
            orders={customerOrders}
            onChanged={async () => {
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["customer", selectedPatient.id] }),
                queryClient.invalidateQueries({ queryKey: ["customers"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard-data"] }),
                queryClient.invalidateQueries({ queryKey: ["inventory"] }),
                queryClient.invalidateQueries({ queryKey: ["pos-products"] }),
              ]);
            }}
          />
        </>
      )}
      <AddNoteModal open={addNoteOpen} onClose={() => setAddNoteOpen(false)} customerId={selectedPatient?.id} />
    </AppLayout>
  );
}

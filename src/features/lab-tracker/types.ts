import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FlaskConical,
  Package,
  Truck,
} from "lucide-react";

import { LAB_STAGES } from "#/verticals/optical/lab/server/list-lab-orders";

export type Stage = (typeof LAB_STAGES)[number]["key"];

export const STAGE_STYLE: Record<Stage, { icon: typeof FlaskConical; color: string; bg: string }> = {
  AWAITING_STOCK: { icon: Package, color: "#64748b", bg: "rgba(100,116,139,0.1)" },
  IN_LAB: { icon: FlaskConical, color: "#2d8a9e", bg: "rgba(45,138,158,0.1)" },
  QUALITY_CHECK: { icon: Eye, color: "#0891b2", bg: "rgba(8,145,178,0.1)" },
  READY_FOR_PICKUP: { icon: CheckCircle2, color: "#22c55e", bg: "rgba(34,197,94,0.1)" },
  REMAKE_IN_PROGRESS: { icon: AlertCircle, color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
  DELIVERED: { icon: Truck, color: "#94a3b8", bg: "rgba(148,163,184,0.1)" },
};

export const labColumns: { id: Stage; label: string; icon: typeof FlaskConical; color: string; bg: string }[] =
  LAB_STAGES.map((stage) => ({ id: stage.key, label: stage.label, ...STAGE_STYLE[stage.key] }));

export function formatDue(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { day: "numeric", month: "short" });
}

export const priorityStyles = {
  urgent: { bg: "rgba(239,68,68,0.1)", text: "#dc2626", label: "URGENT" },
  rush: { bg: "rgba(245,158,11,0.1)", text: "#d97706", label: "RUSH" },
  normal: { bg: "rgba(34,197,94,0.08)", text: "#16a34a", label: "NORMAL" },
};

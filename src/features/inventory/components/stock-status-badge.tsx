import type { InventoryItemStatus } from "@/features/inventory/types";

const STATUS_CONFIG: Record<
  InventoryItemStatus,
  { color: string; label: string; bg: string }
> = {
  in_stock: {
    color: "#22c55e",
    label: "In Stock",
    bg: "rgba(34,197,94,0.1)",
  },
  low: {
    color: "#f59e0b",
    label: "Low Stock",
    bg: "rgba(245,158,11,0.1)",
  },
  out: {
    color: "#ef4444",
    label: "Out of Stock",
    bg: "rgba(239,68,68,0.1)",
  },
};

export function StockStatusBadge({ status }: { status: InventoryItemStatus }) {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded-full truncate"
      style={{ background: config.bg, color: config.color }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
        style={{ background: config.color }}
      />
      {config.label}
    </span>
  );
}

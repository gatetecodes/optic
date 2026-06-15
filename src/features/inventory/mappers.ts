import type { InventoryRow } from "#/platform/inventory/server/list-inventory";

import type { InventoryItemView } from "@/features/inventory/types";

const STATUS_MAP: Record<InventoryRow["status"], InventoryItemView["status"]> = {
  in_stock: "in_stock",
  low_stock: "low",
  out_of_stock: "out",
};

export const INVENTORY_CATEGORIES = ["All", "Frames", "Lenses", "Contact Lenses", "Accessories"];

export function toInventoryItem(row: InventoryRow): InventoryItemView {
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    category: row.category,
    productType: row.productType,
    brand: row.brand,
    qty: row.quantity,
    reorder: row.reorderPoint ?? 0,
    price: row.price,
    cost: row.cost,
    status: STATUS_MAP[row.status],
    imageUrl: row.imageUrl,
    lastEditedAt: row.lastEditedAt,
  };
}

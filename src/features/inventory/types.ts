export type InventoryItemStatus = "in_stock" | "low" | "out";

export interface InventoryItemView {
  id: string;
  name: string;
  sku: string;
  category: string;
  productType: string;
  brand: string;
  qty: number;
  reorder: number;
  price: number | null;
  cost: number | null;
  status: InventoryItemStatus;
  imageUrl: string | null;
  lastEditedAt: string;
}

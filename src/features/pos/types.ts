import type { PosProduct } from "#/platform/catalog/server/pos-data";

export interface CatalogProduct {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  imageUrl: string | null;
}

export function toCatalogProduct(product: PosProduct): CatalogProduct {
  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    category: product.category,
    price: product.price,
    stock: product.inStock,
    imageUrl: product.imageUrl,
  };
}

export type PaymentMethod = "cash" | "card" | "insurance" | "momo";

export interface CartItem {
  id: string;
  name: string;
  price: number;
  qty: number;
  sku: string;
}

export const TIER_COLOR: Record<string, string> = {
  Platinum: "#7c3aed",
  Gold: "#d97706",
  Silver: "#64748b",
};

import type { PosProduct } from "#/platform/catalog/server/pos-data";

export interface CatalogProduct {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  productType: "STOCK" | "SERVICE" | "BUNDLE" | "MADE_TO_ORDER";
  prescriptionPolicy: "REQUIRED" | "OPTIONAL" | "NOT_APPLICABLE";
  opticalMetadata: {
    productFamily: string | null;
    isFrame: boolean;
    isLens: boolean;
    requiresMeasurements: boolean;
    configurableOptions: string[];
  } | null;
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
    productType: product.productType,
    prescriptionPolicy: product.prescriptionPolicy,
    opticalMetadata: product.opticalMetadata,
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
  category: string;
  productType: CatalogProduct["productType"];
  prescriptionPolicy: CatalogProduct["prescriptionPolicy"];
  opticalMetadata: CatalogProduct["opticalMetadata"];
}

export const TIER_COLOR: Record<string, string> = {
  Platinum: "#7c3aed",
  Gold: "#d97706",
  Silver: "#64748b",
};

export function isOpticalCatalogProduct(product: Pick<CatalogProduct, "category" | "productType" | "prescriptionPolicy">) {
  return (
    product.productType === "MADE_TO_ORDER" ||
    product.prescriptionPolicy !== "NOT_APPLICABLE" ||
    product.category === "Frames" ||
    product.category === "Lenses"
  );
}

export function requiresOpticalMeasurements(
  product: Pick<CatalogProduct, "category" | "productType" | "opticalMetadata">,
) {
  return (
    product.opticalMetadata?.requiresMeasurements === true ||
    product.productType === "MADE_TO_ORDER" ||
    product.category === "Lenses"
  );
}

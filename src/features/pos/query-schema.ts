import { z } from "zod";

import { baseListQuerySchema } from "#/shared/lib/list-query";

export const posAvailabilityFilterSchema = z.enum(["all", "in_stock", "out_of_stock"]);
export const posSortBySchema = z.enum(["name", "price", "stock"]);

export const posCatalogQuerySchema = baseListQuerySchema.extend({
  category: z.string().optional().catch("All").default("All"),
  availability: posAvailabilityFilterSchema.catch("all").default("all"),
  sortBy: posSortBySchema.catch("name").default("name"),
  sortDirection: z.enum(["asc", "desc"]).catch("asc").default("asc"),
  customerId: z.string().optional(),
});

export type PosCatalogQuery = z.infer<typeof posCatalogQuerySchema>;

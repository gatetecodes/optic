import { z } from "zod";

import { baseListQuerySchema } from "#/shared/lib/list-query";

export const inventoryStatusFilterSchema = z.enum(["all", "in_stock", "low", "out"]);
export const inventorySortBySchema = z.enum(["lastEditedAt", "name", "price", "quantity"]);

export const inventoryQuerySchema = baseListQuerySchema.extend({
  category: z.string().optional().catch("All").default("All"),
  statusFilter: inventoryStatusFilterSchema.catch("all").default("all"),
  sortBy: inventorySortBySchema.catch("lastEditedAt").default("lastEditedAt"),
  sortDirection: z.enum(["asc", "desc"]).catch("desc").default("desc"),
});

export type InventoryQuery = z.infer<typeof inventoryQuerySchema>;

import { z } from "zod";

import { baseListQuerySchema } from "#/shared/lib/list-query";

export const customerSortBySchema = z.enum(["name", "lastVisit", "orderCount"]);

export const customersQuerySchema = baseListQuerySchema.extend({
  sortBy: customerSortBySchema.catch("name").default("name"),
  sortDirection: z.enum(["asc", "desc"]).catch("asc").default("asc"),
  selectedId: z.string().optional().catch(undefined),
});

export type CustomersQuery = z.infer<typeof customersQuerySchema>;

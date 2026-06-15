import { z } from "zod";

import { baseListQuerySchema } from "#/shared/lib/list-query";

export const labPriorityFilterSchema = z.enum(["all", "urgent", "rush", "normal"]);
export const labDueFilterSchema = z.enum(["all", "overdue", "due_soon"]);
export const labSortBySchema = z.enum(["dueDate", "patient", "priority"]);
export const labStatusFilterSchema = z.enum([
  "all",
  "AWAITING_STOCK",
  "IN_LAB",
  "QUALITY_CHECK",
  "READY_FOR_PICKUP",
  "REMAKE_IN_PROGRESS",
  "DELIVERED",
]);

export const labTrackerQuerySchema = baseListQuerySchema.extend({
  status: labStatusFilterSchema.catch("all").default("all"),
  priority: labPriorityFilterSchema.catch("all").default("all"),
  due: labDueFilterSchema.catch("all").default("all"),
  sortBy: labSortBySchema.catch("dueDate").default("dueDate"),
  sortDirection: z.enum(["asc", "desc"]).catch("asc").default("asc"),
  pageSize: z.coerce.number().int().min(1).max(500).catch(200).default(200),
});

export type LabTrackerQuery = z.infer<typeof labTrackerQuerySchema>;

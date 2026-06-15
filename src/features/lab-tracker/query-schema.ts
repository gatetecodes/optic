import { z } from "zod";

import { baseListQuerySchema } from "#/shared/lib/list-query";

export const labPriorityFilterSchema = z.enum(["all", "urgent", "rush", "normal"]);
export const labDueFilterSchema = z.enum(["all", "overdue", "due_soon"]);
export const labSortBySchema = z.enum(["dueDate", "patient", "priority"]);

export const labTrackerQuerySchema = baseListQuerySchema.extend({
  status: z.string().optional().catch("all").default("all"),
  priority: labPriorityFilterSchema.catch("all").default("all"),
  due: labDueFilterSchema.catch("all").default("all"),
  sortBy: labSortBySchema.catch("dueDate").default("dueDate"),
  sortDirection: z.enum(["asc", "desc"]).catch("asc").default("asc"),
  pageSize: z.coerce.number().int().min(1).max(500).catch(200).default(200),
});

export type LabTrackerQuery = z.infer<typeof labTrackerQuerySchema>;

import { z } from "zod";

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 10;
export const DEFAULT_SORT_DIRECTION = "asc" as const;

export const sortDirectionSchema = z.enum(["asc", "desc"]);

export const baseListQuerySchema = z.object({
  search: z.string().optional().catch("").default(""),
  page: z.coerce.number().int().min(1).catch(DEFAULT_PAGE).default(DEFAULT_PAGE),
  pageSize: z.coerce.number().int().min(1).max(100).catch(DEFAULT_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  sortBy: z.string().optional().catch(undefined),
  sortDirection: sortDirectionSchema.catch(DEFAULT_SORT_DIRECTION).default(DEFAULT_SORT_DIRECTION),
});

export type BaseListQuery = z.infer<typeof baseListQuerySchema>;

export interface PaginatedListResult<TData> {
  rows: TData[];
  total: number;
  page: number;
  pageSize: number;
}

export function paginateArray<TData>(
  rows: TData[],
  page: number,
  pageSize: number,
): PaginatedListResult<TData> {
  const total = rows.length;
  const start = Math.max(0, (page - 1) * pageSize);

  return {
    rows: rows.slice(start, start + pageSize),
    total,
    page,
    pageSize,
  };
}

export function normalizeSearchTerm(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

export function includesSearchValue(values: Array<string | null | undefined>, search: string) {
  if (!search) return true;

  return values.some((value) => value?.toLowerCase().includes(search));
}

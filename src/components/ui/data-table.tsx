import type { ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";

import { DataTableEmptyState } from "@/components/ui/data-table-empty-state";
import { DataTablePagination } from "@/components/ui/data-table-pagination";
import { DataTableSkeleton } from "@/components/ui/data-table-skeleton";
import { cn } from "@/lib/utils";

export interface DataTableColumnMeta {
  headerClassName?: string;
  cellClassName?: string;
}

interface DataTableProps<TData> {
  columns: Array<ColumnDef<TData>>;
  data: TData[];
  total: number;
  page: number;
  pageSize: number;
  sorting: SortingState;
  onSortingChange: (sorting: SortingState) => void;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
  emptyState?: ReactNode;
  className?: string;
  showPagination?: boolean;
}

export function DataTable<TData>({
  columns,
  data,
  total,
  page,
  pageSize,
  sorting,
  onSortingChange,
  onPageChange,
  isLoading = false,
  emptyState,
  className,
  showPagination,
}: DataTableProps<TData>) {
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
    manualPagination: true,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    state: { sorting },
    onSortingChange: (updater) => {
      const nextSorting = typeof updater === "function" ? updater(sorting) : updater;
      onSortingChange(nextSorting);
    },
  });

  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full text-sm">
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr
              key={headerGroup.id}
              className="border-b border-border"
              style={{ background: "#f8fafc" }}
            >
              {headerGroup.headers.map((header) => (
                <th
                  key={header.id}
                  className={cn(
                    "text-left text-xs font-semibold text-muted-foreground px-4 py-3 whitespace-nowrap",
                    (header.column.columnDef.meta as DataTableColumnMeta | undefined)?.headerClassName,
                  )}
                >
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {isLoading ? null : table.getRowModel().rows.map((row) => (
            <tr
              key={row.id}
              className="border-b border-border hover:bg-muted/30 transition-colors"
            >
              {row.getVisibleCells().map((cell) => (
                <td
                  key={cell.id}
                  className={cn(
                    "px-4 py-3 align-middle",
                    (cell.column.columnDef.meta as DataTableColumnMeta | undefined)?.cellClassName,
                  )}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {isLoading ? (
        <DataTableSkeleton columnCount={columns.length} />
      ) : data.length === 0 ? (
        emptyState ?? (
          <DataTableEmptyState
            title="No results"
            description="Try a different search or filter."
          />
        )
      ) : null}

      {!isLoading && total > 0 && (showPagination ?? total > pageSize) ? (
        <DataTablePagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={onPageChange}
        />
      ) : null}
    </div>
  );
}

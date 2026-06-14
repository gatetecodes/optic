import type { ReactNode } from "react";

interface DataTableToolbarProps {
  children: ReactNode;
}

export function DataTableToolbar({ children }: DataTableToolbarProps) {
  return (
    <div className="p-3 border-b border-border flex flex-col sm:flex-row items-start sm:items-center gap-3 flex-wrap">
      {children}
    </div>
  );
}

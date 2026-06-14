import type { LucideIcon } from "lucide-react";

interface DataTableEmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
}

export function DataTableEmptyState({
  icon: Icon,
  title,
  description,
}: DataTableEmptyStateProps) {
  return (
    <div className="py-12 flex flex-col items-center text-center text-sm">
      {Icon ? <Icon className="w-8 h-8 text-muted-foreground/50 mb-2" /> : null}
      <p className="font-medium text-foreground">{title}</p>
      <p className="text-muted-foreground">{description}</p>
    </div>
  );
}

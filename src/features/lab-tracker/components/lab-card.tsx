import { ArrowRight, Calendar, MoreHorizontal, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDue, labColumns, priorityStyles, type Stage } from "@/features/lab-tracker/types";
import type { LabOrderItem } from "#/verticals/optical/lab/server/list-lab-orders";

export function LabCard({
  order,
  onMove,
}: {
  order: LabOrderItem;
  onMove: (id: string, stage: Stage) => void;
}) {
  const priority = priorityStyles[order.priority];

  return (
    <div className="bg-white rounded-xl border border-border p-3 shadow-sm hover:shadow-sm transition-all group">
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span
            className="text-xs font-bold px-1.5 py-0.5 rounded-md"
            style={{ background: "rgba(45,138,158,0.1)", color: "#1a4a6e" }}
          >
            {order.orderRef}
          </span>
          <span
            className="text-[10px] font-bold px-1.5 py-0.5 rounded-md uppercase"
            style={{ background: priority.bg, color: priority.text }}
          >
            {priority.label}
          </span>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity">
              <MoreHorizontal className="w-3.5 h-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuSeparator />
            <p className="text-xs font-semibold text-muted-foreground px-2 py-1">Move to Stage</p>
            {labColumns
              .filter((column) => column.id !== order.status)
              .map((column) => (
                <DropdownMenuItem key={column.id} className="text-xs" onClick={() => onMove(order.id, column.id)}>
                  <ArrowRight className="w-3 h-3 mr-2" />
                  {column.label}
                </DropdownMenuItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex items-center gap-2 mb-2">
        <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "rgba(26,74,110,0.12)" }}>
          <User className="w-3 h-3" style={{ color: "#1a4a6e" }} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-foreground truncate">{order.patient}</p>
          <p className="text-[10px] text-muted-foreground truncate">{order.orderRef}</p>
        </div>
      </div>

      <div className="space-y-1 mb-2">
        <p className="text-xs text-foreground font-medium truncate">{order.frame}</p>
        <p className="text-[10px] text-muted-foreground truncate">{order.lensType}</p>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-border">
        <div className="flex items-center gap-1">
          <Calendar className="w-3 h-3 text-muted-foreground" />
          <span className="text-[10px] text-muted-foreground">{formatDue(order.dueDate)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {order.daysLeft !== null ? (
            <span
              className="text-[10px] font-semibold"
              style={{
                color:
                  order.daysLeft < 0
                    ? "#94a3b8"
                    : order.daysLeft === 0
                      ? "#ef4444"
                      : order.daysLeft === 1
                        ? "#f59e0b"
                        : "#64748b",
              }}
            >
              {order.daysLeft < 0 ? "Overdue" : order.daysLeft === 0 ? "Due Today!" : `${order.daysLeft} days`}
            </span>
          ) : null}
          {order.technician ? (
            <div
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
              style={{ background: "rgba(45,138,158,0.1)", color: "#2d8a9e" }}
            >
              {order.technician}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

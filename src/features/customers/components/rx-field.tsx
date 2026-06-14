import { cn } from "@/lib/utils";

export const RxField = ({
  label,
  value,
  onChange,
  editing,
  warning,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  editing: boolean;
  warning?: boolean;
}) => (
  <div className="flex flex-col gap-1">
    <label className="text-xs font-bold text-center" style={{ color: "#64748b" }}>
      {label}
    </label>
    {editing ? (
      <input
        className={cn(
          "w-full h-9 text-center text-sm font-semibold rounded-lg border-2 transition-colors focus:outline-none",
          warning ? "border-amber-400" : "focus:border-[#2d8a9e]",
        )}
        style={{
          borderColor: warning ? "#f59e0b" : "#e2e8f0",
          color: "#0c2340",
          background: "white",
        }}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
      />
    ) : (
      <div
        className={cn(
          "w-full h-9 flex items-center justify-center text-sm font-semibold rounded-lg border-2",
          warning ? "bg-amber-50" : "bg-slate-50",
        )}
        style={{
          borderColor: warning ? "#f59e0b" : "#e2e8f0",
          color: "#0c2340",
        }}
      >
        {value || "—"}
      </div>
    )}
  </div>
);

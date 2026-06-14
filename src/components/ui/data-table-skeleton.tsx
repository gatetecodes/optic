interface DataTableSkeletonProps {
  columnCount: number;
  rowCount?: number;
}

export function DataTableSkeleton({
  columnCount,
  rowCount = 5,
}: DataTableSkeletonProps) {
  return (
    <div className="py-4">
      {Array.from({ length: rowCount }).map((_, rowIndex) => (
        <div
          key={rowIndex}
          className="grid gap-3 px-4 py-3 border-b border-border"
          style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columnCount }).map((__, columnIndex) => (
            <div key={`${rowIndex}-${columnIndex}`} className="h-4 rounded bg-muted animate-pulse" />
          ))}
        </div>
      ))}
    </div>
  );
}

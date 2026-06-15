import type { ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ClipboardCheck,
  ClipboardList,
  Edit,
  Package,
  PackagePlus,
  RefreshCw,
  ShoppingCart,
  Trash2,
  Undo2,
} from 'lucide-react'

import { CurrencyAmount } from '@/components/ui/currency-amount'
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header'
import { DataTableRowActions } from '@/components/ui/data-table-row-actions'
import type { DataTableColumnMeta } from '@/components/ui/data-table'
import { Button } from '@/components/ui/button'
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { StockStatusBadge } from '@/features/inventory/components/stock-status-badge'
import type { InventoryItemView } from '@/features/inventory/types'
import { formatDateTime } from '#/shared/lib/formatting'
import type {
  PurchaseOrderRow,
  ReorderSuggestionRow,
  StockMovementRow,
} from '#/platform/inventory/server/procurement'
import type { TransferRow } from '#/platform/inventory/server/inventory-ops'

function formatShortDate(value: string | null) {
  if (!value) return '—'

  return new Date(value).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
  })
}

function humanize(value: string | null | undefined) {
  if (!value) return '—'
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

type MovementMeta = {
  label: string
  icon: typeof Package
  color: string
  bg: string
}

const MOVEMENT_META: Record<string, MovementMeta> = {
  RECEIPT: {
    label: 'Receipt',
    icon: ArrowDownToLine,
    color: '#16a34a',
    bg: 'rgba(34,197,94,0.1)',
  },
  SALE: {
    label: 'Sale',
    icon: ShoppingCart,
    color: '#dc2626',
    bg: 'rgba(239,68,68,0.1)',
  },
  RETURN: {
    label: 'Return',
    icon: Undo2,
    color: '#16a34a',
    bg: 'rgba(34,197,94,0.1)',
  },
  ADJUSTMENT: {
    label: 'Adjustment',
    icon: RefreshCw,
    color: '#2d8a9e',
    bg: 'rgba(45,138,158,0.1)',
  },
  TRANSFER_IN: {
    label: 'Transfer In',
    icon: ArrowLeftRight,
    color: '#16a34a',
    bg: 'rgba(34,197,94,0.1)',
  },
  TRANSFER_OUT: {
    label: 'Transfer Out',
    icon: ArrowLeftRight,
    color: '#dc2626',
    bg: 'rgba(239,68,68,0.1)',
  },
  COUNT: {
    label: 'Count',
    icon: ClipboardList,
    color: '#64748b',
    bg: 'rgba(100,116,139,0.1)',
  },
  REMAKE: {
    label: 'Remake',
    icon: RefreshCw,
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.1)',
  },
}

function movementMeta(type: string): MovementMeta {
  return (
    MOVEMENT_META[type] ?? {
      label: humanize(type),
      icon: RefreshCw,
      color: '#64748b',
      bg: 'rgba(100,116,139,0.1)',
    }
  )
}

const PO_STATUS_STYLE: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  DRAFT: { label: 'Draft', color: '#64748b', bg: 'rgba(100,116,139,0.12)' },
  SUBMITTED: {
    label: 'Submitted',
    color: '#2d8a9e',
    bg: 'rgba(45,138,158,0.12)',
  },
  PARTIALLY_RECEIVED: {
    label: 'Partial',
    color: '#d97706',
    bg: 'rgba(245,158,11,0.12)',
  },
  RECEIVED: {
    label: 'Received',
    color: '#16a34a',
    bg: 'rgba(34,197,94,0.12)',
  },
  CANCELLED: {
    label: 'Cancelled',
    color: '#dc2626',
    bg: 'rgba(239,68,68,0.12)',
  },
}

function poStatusStyle(status: string) {
  return (
    PO_STATUS_STYLE[status] ?? {
      label: humanize(status),
      color: '#64748b',
      bg: 'rgba(100,116,139,0.12)',
    }
  )
}

const centeredMeta = {
  headerClassName: 'text-center',
  cellClassName: 'text-center',
} satisfies DataTableColumnMeta

const rightMeta = {
  headerClassName: 'text-right',
  cellClassName: 'text-right',
} satisfies DataTableColumnMeta

export function createInventoryCatalogColumns(actions: {
  onEdit: (item: InventoryItemView) => void
  onAdjust: (item: InventoryItemView) => void
  onRecordCount: (item: InventoryItemView) => void
  onDelete: (item: InventoryItemView) => void
}): Array<ColumnDef<InventoryItemView>> {
  return [
    {
      accessorKey: 'sku',
      header: 'SKU',
      cell: ({ row }) => (
        <span
          className="text-xs font-mono font-semibold"
          style={{ color: '#2d8a9e' }}
        >
          {row.original.sku}
        </span>
      ),
    },
    {
      accessorKey: 'name',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Product" />
      ),
      cell: ({ row }) => {
        const item = row.original

        return (
          <div className="flex items-center gap-2.5">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt=""
                className="w-8 h-8 rounded-md object-cover flex-shrink-0 bg-muted"
              />
            ) : (
              <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center flex-shrink-0">
                <Package className="w-4 h-4 text-muted-foreground/50" />
              </div>
            )}
            <p className="font-medium text-foreground text-sm leading-tight">
              {item.name}
            </p>
          </div>
        )
      },
    },
    {
      accessorKey: 'category',
      header: 'Category',
      cell: ({ row }) => (
        <span className="text-xs px-2 py-1 rounded-lg bg-muted text-muted-foreground font-medium truncate">
          {row.original.category}
        </span>
      ),
    },
    {
      accessorKey: 'brand',
      header: 'Brand',
      cell: ({ row }) => (
        <span className="text-sm text-foreground">{row.original.brand}</span>
      ),
    },
    {
      accessorKey: 'price',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Price" />
      ),
      cell: ({ row }) => (
        <CurrencyAmount
          amount={row.original.price}
          amountClassName="font-semibold"
        />
      ),
    },
    {
      id: 'quantity',
      accessorKey: 'qty',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Quantity" />
      ),
      cell: ({ row }) => {
        const item = row.original

        return (
          <div className="flex items-center gap-1.5">
            <span
              className={[
                'text-sm font-bold',
                item.status === 'out'
                  ? 'text-red-600'
                  : item.status === 'low'
                    ? 'text-amber-600'
                    : 'text-foreground',
              ].join(' ')}
            >
              {item.qty}
            </span>
            <span className="text-xs text-muted-foreground">
              / {item.reorder} min
            </span>
          </div>
        )
      },
    },
    {
      accessorKey: 'status',
      header: 'Availability',
      cell: ({ row }) => <StockStatusBadge status={row.original.status} />,
    },
    {
      accessorKey: 'lastEditedAt',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Last Edited" />
      ),
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {formatDateTime(row.original.lastEditedAt)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      meta: rightMeta,
      enableSorting: false,
      cell: ({ row }) => (
        <DataTableRowActions>
          <DropdownMenuItem
            className="text-xs"
            onClick={() => actions.onEdit(row.original)}
          >
            <Edit className="w-3 h-3 mr-2" /> Edit Product
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-xs"
            onClick={() => actions.onAdjust(row.original)}
          >
            <RefreshCw className="w-3 h-3 mr-2" /> Adjust Quantity
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-xs"
            onClick={() => actions.onRecordCount(row.original)}
          >
            <ClipboardCheck className="w-3 h-3 mr-2" /> Record Count
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-xs text-red-600"
            onClick={() => actions.onDelete(row.original)}
          >
            <Trash2 className="w-3 h-3 mr-2" /> Delete Product
          </DropdownMenuItem>
        </DataTableRowActions>
      ),
    },
  ]
}

export const stockMovementColumns: Array<ColumnDef<StockMovementRow>> = [
  {
    accessorKey: 'createdAt',
    header: 'Date',
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground whitespace-nowrap">
        {formatShortDate(row.original.createdAt)}
      </span>
    ),
  },
  {
    accessorKey: 'productName',
    header: 'Product',
    cell: ({ row }) => (
      <>
        <p className="font-medium text-foreground text-sm leading-tight">
          {row.original.productName}
        </p>
        <span className="text-xs font-mono" style={{ color: '#2d8a9e' }}>
          {row.original.sku}
        </span>
      </>
    ),
  },
  {
    accessorKey: 'movementType',
    header: 'Type',
    cell: ({ row }) => {
      const meta = movementMeta(row.original.movementType)
      const Icon = meta.icon

      return (
        <span
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded-full whitespace-nowrap"
          style={{ background: meta.bg, color: meta.color }}
        >
          <Icon className="w-3 h-3" />
          {meta.label}
        </span>
      )
    },
  },
  {
    accessorKey: 'reasonCode',
    header: 'Reason',
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground">
        {humanize(row.original.reasonCode)}
        {row.original.referenceLabel
          ? ` · ${humanize(row.original.referenceLabel)}`
          : ''}
      </span>
    ),
  },
  {
    accessorKey: 'quantityDelta',
    header: 'Change',
    meta: rightMeta,
    cell: ({ row }) => {
      const positive = row.original.quantityDelta >= 0

      return (
        <span
          className="text-sm font-bold whitespace-nowrap"
          style={{ color: positive ? '#16a34a' : '#dc2626' }}
        >
          {positive ? '+' : ''}
          {row.original.quantityDelta}
        </span>
      )
    },
  },
]

export function createReorderColumns(actions: {
  onReorder: (item: ReorderSuggestionRow) => void
}): Array<ColumnDef<ReorderSuggestionRow>> {
  return [
    {
      accessorKey: 'productName',
      header: 'Product',
      cell: ({ row }) => {
        const item = row.original
        const openPurchaseOrder =
          item.latestPurchaseOrder &&
          item.latestPurchaseOrder.status !== 'RECEIVED' &&
          item.latestPurchaseOrder.status !== 'CANCELLED'

        return (
          <>
            <p className="font-medium text-foreground text-sm leading-tight">
              {item.productName}
            </p>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-mono" style={{ color: '#2d8a9e' }}>
                {item.sku}
              </span>
              {openPurchaseOrder && item.latestPurchaseOrder ? (
                <span
                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                  style={{
                    background: 'rgba(45,138,158,0.1)',
                    color: '#2d8a9e',
                  }}
                >
                  {item.latestPurchaseOrder.reference} pending
                </span>
              ) : null}
            </div>
          </>
        )
      },
    },
    {
      accessorKey: 'onHandQuantity',
      header: 'On Hand',
      meta: centeredMeta,
      cell: ({ row }) => (
        <span
          className="text-sm font-bold"
          style={{
            color:
              row.original.status === 'out_of_stock' ? '#dc2626' : '#d97706',
          }}
        >
          {row.original.onHandQuantity}
        </span>
      ),
    },
    {
      accessorKey: 'reorderPoint',
      header: 'Reorder Pt',
      meta: centeredMeta,
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {row.original.reorderPoint}
        </span>
      ),
    },
    {
      accessorKey: 'suggestedQuantity',
      header: 'Suggested',
      meta: centeredMeta,
      cell: ({ row }) => (
        <span className="text-sm font-bold" style={{ color: '#2d8a9e' }}>
          {row.original.suggestedQuantity}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <StockStatusBadge
          status={row.original.status === 'out_of_stock' ? 'out' : 'low'}
        />
      ),
    },
    {
      id: 'actions',
      header: '',
      meta: rightMeta,
      enableSorting: false,
      cell: ({ row }) => (
        <Button
          size="sm"
          className="h-7 text-xs"
          style={{ background: '#2d8a9e', color: 'white' }}
          onClick={() => actions.onReorder(row.original)}
        >
          <PackagePlus className="w-3 h-3 mr-1" /> Reorder
        </Button>
      ),
    },
  ]
}

export function createPurchaseOrderColumns(actions: {
  renderReceiveAction: (purchaseOrder: PurchaseOrderRow) => ReactNode
}): Array<ColumnDef<PurchaseOrderRow>> {
  return [
    {
      accessorKey: 'reference',
      header: 'PO #',
      cell: ({ row }) => (
        <span
          className="text-xs font-mono font-semibold"
          style={{ color: '#2d8a9e' }}
        >
          {row.original.reference}
        </span>
      ),
    },
    {
      accessorKey: 'supplierName',
      header: 'Supplier',
      cell: ({ row }) => (
        <span className="text-sm text-foreground">
          {row.original.supplierName}
        </span>
      ),
    },
    {
      id: 'items',
      header: 'Items',
      cell: ({ row }) => {
        const ordered = row.original.lines.reduce(
          (sum, line) => sum + line.quantityOrdered,
          0,
        )
        const received = row.original.lines.reduce(
          (sum, line) => sum + line.quantityReceived,
          0,
        )

        return (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {row.original.lineCount} item
            {row.original.lineCount === 1 ? '' : 's'} · {received}/{ordered}{' '}
            units
          </span>
        )
      },
    },
    {
      accessorKey: 'orderedAt',
      header: 'Ordered',
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {formatShortDate(row.original.orderedAt ?? row.original.createdAt)}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const status = poStatusStyle(row.original.status)

        return (
          <span
            className="text-xs font-semibold px-2 py-1 rounded-full whitespace-nowrap"
            style={{
              background: status.bg,
              color: status.color,
            }}
          >
            {status.label}
          </span>
        )
      },
    },
    {
      id: 'receive',
      header: '',
      meta: rightMeta,
      enableSorting: false,
      cell: ({ row }) => actions.renderReceiveAction(row.original),
    },
  ]
}

const TRANSFER_STATUS_STYLE: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  IN_TRANSIT: {
    label: 'In Transit',
    color: '#d97706',
    bg: 'rgba(245,158,11,0.12)',
  },
  RECEIVED: { label: 'Received', color: '#16a34a', bg: 'rgba(34,197,94,0.12)' },
  CANCELLED: {
    label: 'Cancelled',
    color: '#dc2626',
    bg: 'rgba(239,68,68,0.12)',
  },
}

function transferStatusStyle(status: string) {
  return (
    TRANSFER_STATUS_STYLE[status] ?? {
      label: humanize(status),
      color: '#64748b',
      bg: 'rgba(100,116,139,0.12)',
    }
  )
}

export function createTransferColumns(actions: {
  renderReceiveAction: (transfer: TransferRow) => ReactNode
}): Array<ColumnDef<TransferRow>> {
  return [
    {
      accessorKey: 'reference',
      header: 'Transfer #',
      cell: ({ row }) => (
        <span
          className="text-xs font-mono font-semibold"
          style={{ color: '#2d8a9e' }}
        >
          {row.original.reference}
        </span>
      ),
    },
    {
      accessorKey: 'productName',
      header: 'Product',
      cell: ({ row }) => (
        <>
          <p className="font-medium text-foreground text-sm leading-tight">
            {row.original.productName}
          </p>
          <span className="text-xs font-mono" style={{ color: '#2d8a9e' }}>
            {row.original.sku}
          </span>
        </>
      ),
    },
    {
      id: 'route',
      header: 'Route',
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap">
          {row.original.fromBranch}
          <ArrowLeftRight className="w-3 h-3" style={{ color: '#2d8a9e' }} />
          {row.original.toBranch}
        </span>
      ),
    },
    {
      accessorKey: 'quantity',
      header: 'Qty',
      meta: centeredMeta,
      cell: ({ row }) => (
        <span className="text-sm font-bold" style={{ color: '#0c2340' }}>
          {row.original.quantity}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const status = transferStatusStyle(row.original.status)

        return (
          <span
            className="text-xs font-semibold px-2 py-1 rounded-full whitespace-nowrap"
            style={{ background: status.bg, color: status.color }}
          >
            {status.label}
          </span>
        )
      },
    },
    {
      id: 'receive',
      header: '',
      meta: rightMeta,
      enableSorting: false,
      cell: ({ row }) => actions.renderReceiveAction(row.original),
    },
  ]
}

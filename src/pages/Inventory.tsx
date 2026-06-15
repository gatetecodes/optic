import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { SortingState } from '@tanstack/react-table'
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  Download,
  Filter,
  Package,
  Plus,
  Search,
  TrendingDown,
  Truck,
  Upload,
} from 'lucide-react'

import AppLayout from '@/components/AppLayout'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { DataTableEmptyState } from '@/components/ui/data-table-empty-state'
import { DataTableToolbar } from '@/components/ui/data-table-toolbar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  AdjustStockModal,
} from '@/features/inventory/components/adjust-stock-modal'
import { AddProductModal } from '@/features/inventory/components/add-product-modal'
import { CreatePurchaseOrderModal } from '@/features/inventory/components/create-purchase-order-modal'
import { DeleteProductModal } from '@/features/inventory/components/delete-product-modal'
import { EditProductModal } from '@/features/inventory/components/edit-product-modal'
import { ReceivePurchaseOrderButton } from '@/features/inventory/components/receive-purchase-order-button'
import { ReceiveTransferButton } from '@/features/inventory/components/receive-transfer-button'
import { RecordCountModal } from '@/features/inventory/components/record-count-modal'
import { NewTransferModal } from '@/features/inventory/components/new-transfer-modal'
import {
  createInventoryCatalogColumns,
  createPurchaseOrderColumns,
  createReorderColumns,
  createTransferColumns,
  stockMovementColumns,
} from '@/features/inventory/columns'
import {
  INVENTORY_CATEGORIES,
  toInventoryItem,
} from '@/features/inventory/mappers'
import type { InventoryItemView } from '@/features/inventory/types'
import { cn } from '@/lib/utils'
import { listProcurementSnapshot } from '#/platform/inventory/server/procurement'
import type { ReorderSuggestionRow } from '#/platform/inventory/server/procurement'
import { listTransfers } from '#/platform/inventory/server/inventory-ops'
import { listInventory } from '#/platform/inventory/server/list-inventory'

type InventoryItem = InventoryItemView

const inventoryRouteApi = getRouteApi('/inventory')

export default function Inventory() {
  const navigate = useNavigate({ from: '/inventory' })
  const query = inventoryRouteApi.useSearch()
  const [addProductOpen, setAddProductOpen] = useState(false)
  const [editProduct, setEditProduct] = useState<InventoryItem | null>(null)
  const [adjustStockItem, setAdjustStockItem] = useState<InventoryItem | null>(
    null,
  )
  const [deleteItem, setDeleteItem] = useState<InventoryItem | null>(null)
  const [recordCountItem, setRecordCountItem] = useState<InventoryItem | null>(
    null,
  )
  const [transferOpen, setTransferOpen] = useState(false)
  const [purchaseOrderItem, setPurchaseOrderItem] =
    useState<ReorderSuggestionRow | null>(null)
  const [movementSorting, setMovementSorting] = useState<SortingState>([])
  const [reorderSorting, setReorderSorting] = useState<SortingState>([])
  const [purchaseOrderSorting, setPurchaseOrderSorting] = useState<SortingState>(
    [],
  )
  const [transferSorting, setTransferSorting] = useState<SortingState>([])

  const { data, isPending } = useQuery({
    queryKey: ['inventory', query],
    queryFn: () => listInventory({ data: query }),
  })
  const { data: procurementData, isPending: procurementPending } = useQuery({
    queryKey: ['inventory-procurement'],
    queryFn: () => listProcurementSnapshot(),
  })
  const { data: transfers = [], isPending: transfersPending } = useQuery({
    queryKey: ['inventory-transfers'],
    queryFn: () => listTransfers(),
  })

  const items = (data?.rows ?? []).map(toInventoryItem)
  const reorderItems = procurementData?.reorderSuggestions ?? []
  const stockMovements = procurementData?.stockMovements ?? []
  const purchaseOrders = procurementData?.purchaseOrders ?? []
  const catalogSorting: SortingState = [
    { id: query.sortBy, desc: query.sortDirection === 'desc' },
  ]
  const catalogColumns = createInventoryCatalogColumns({
    onEdit: setEditProduct,
    onAdjust: setAdjustStockItem,
    onRecordCount: setRecordCountItem,
    onDelete: setDeleteItem,
  })
  const reorderColumns = createReorderColumns({
    onReorder: setPurchaseOrderItem,
  })
  const purchaseOrderColumns = createPurchaseOrderColumns({
    renderReceiveAction: (purchaseOrder) => (
      <ReceivePurchaseOrderButton purchaseOrder={purchaseOrder} />
    ),
  })
  const transferColumns = createTransferColumns({
    renderReceiveAction: (transfer) => <ReceiveTransferButton transfer={transfer} />,
  })

  const totals = {
    total: data?.summary.totalSkus ?? 0,
    in_stock: data?.summary.inStock ?? 0,
    low: data?.summary.lowStock ?? 0,
    out: data?.summary.outOfStock ?? 0,
  }

  return (
    <AppLayout
      title="Inventory Management"
      subtitle="Stock levels, movements, and reordering"
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {[
          {
            label: 'Total Products (SKUs)',
            value: totals.total,
            icon: Package,
            color: '#2d8a9e',
            bg: 'rgba(45,138,158,0.1)',
          },
          {
            label: 'In Stock',
            value: totals.in_stock,
            icon: Package,
            color: '#22c55e',
            bg: 'rgba(34,197,94,0.1)',
          },
          {
            label: 'Low Stock',
            value: totals.low,
            icon: TrendingDown,
            color: '#f59e0b',
            bg: 'rgba(245,158,11,0.1)',
          },
          {
            label: 'Out of Stock',
            value: totals.out,
            icon: AlertTriangle,
            color: '#ef4444',
            bg: 'rgba(239,68,68,0.1)',
          },
        ].map((summaryCard) => {
          const Icon = summaryCard.icon
          return (
            <Card key={summaryCard.label} className="shadow-sm">
              <CardContent className="p-3 flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: summaryCard.bg }}
                >
                  <Icon
                    className="w-4 h-4"
                    style={{ color: summaryCard.color }}
                  />
                </div>
                <div>
                  <div
                    className="text-xl font-bold"
                    style={{ fontFamily: 'Sora, sans-serif', color: '#0c2340' }}
                  >
                    {summaryCard.value}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {summaryCard.label}
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Tabs defaultValue="catalog">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <TabsList className="h-9">
            <TabsTrigger value="catalog" className="text-xs">
              All Products
            </TabsTrigger>
            <TabsTrigger value="movements" className="text-xs">
              Stock Movements
            </TabsTrigger>
            <TabsTrigger value="reorder" className="text-xs">
              Reordering
            </TabsTrigger>
            <TabsTrigger value="transfers" className="text-xs">
              Transfers
            </TabsTrigger>
          </TabsList>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" className="h-8 text-xs">
              <Upload className="w-3 h-3 mr-1" /> Import
            </Button>
            <Button variant="outline" size="sm" className="h-8 text-xs">
              <Download className="w-3 h-3 mr-1" /> Export CSV
            </Button>
            <Button
              size="sm"
              className="h-8 text-xs"
              style={{ background: '#2d8a9e', color: 'white' }}
              onClick={() => setAddProductOpen(true)}
            >
              <Plus className="w-3 h-3 mr-1" /> Add Product
            </Button>
          </div>
        </div>

        <TabsContent value="catalog">
          <Card className="shadow-sm">
            <DataTableToolbar>
              <div className="relative flex-1 min-w-0 max-w-64">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search products..."
                  className="pl-8 h-8 text-xs"
                  value={query.search}
                  onChange={(event) =>
                    navigate({
                      search: (previous) => ({
                        ...previous,
                        page: 1,
                        search: event.target.value,
                      }),
                    })
                  }
                />
              </div>
              <div className="flex gap-2 flex-wrap">
                {INVENTORY_CATEGORIES.map((inventoryCategory) => (
                  <button
                    key={inventoryCategory}
                    onClick={() =>
                      navigate({
                        search: (previous) => ({
                          ...previous,
                          category: inventoryCategory,
                          page: 1,
                        }),
                      })
                    }
                    className={cn(
                      'text-xs px-3 py-1.5 rounded-lg font-medium transition-colors',
                      query.category === inventoryCategory
                        ? 'text-white'
                        : 'text-muted-foreground hover:text-foreground bg-muted hover:bg-muted/80',
                    )}
                    style={
                      query.category === inventoryCategory
                        ? { background: '#2d8a9e' }
                        : {}
                    }
                  >
                    {inventoryCategory}
                  </button>
                ))}
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs ml-auto"
                  >
                    <Filter className="w-3 h-3 mr-1" />
                    Stock
                    <ChevronDown className="w-3 h-3 ml-1" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  {[
                    { v: 'all', l: 'All Stock' },
                    { v: 'in_stock', l: 'In Stock' },
                    { v: 'low', l: 'Low Stock' },
                    { v: 'out', l: 'Out of Stock' },
                  ].map((stockOption) => (
                    <DropdownMenuItem
                      key={stockOption.v}
                      onClick={() =>
                        navigate({
                          search: (previous) => ({
                            ...previous,
                            page: 1,
                            statusFilter: stockOption.v as
                              | 'all'
                              | 'in_stock'
                              | 'low'
                              | 'out',
                          }),
                        })
                      }
                      className={cn(
                        'text-xs',
                        query.statusFilter === stockOption.v && 'font-semibold',
                      )}
                    >
                      {query.statusFilter === stockOption.v && '✓ '}
                      {stockOption.l}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </DataTableToolbar>

            <DataTable
              columns={catalogColumns}
              data={items}
              total={data?.total ?? 0}
              page={data?.page ?? query.page}
              pageSize={data?.pageSize ?? query.pageSize}
              showPagination
              sorting={catalogSorting}
              onSortingChange={(sorting) => {
                const next = sorting[0]
                navigate({
                  search: (previous) => ({
                    ...previous,
                    page: 1,
                    sortBy: (next.id as
                      | 'lastEditedAt'
                      | 'name'
                      | 'price'
                      | 'quantity'
                      | undefined) ?? 'lastEditedAt',
                    sortDirection: next.desc ? 'desc' : 'asc',
                  }),
                })
              }}
              onPageChange={(page) =>
                navigate({
                  search: (previous) => ({
                    ...previous,
                    page,
                  }),
                })
              }
              isLoading={isPending}
              emptyState={
                <DataTableEmptyState
                  icon={Package}
                  title={totals.total === 0 ? 'No products yet' : 'No matches'}
                  description={
                    totals.total === 0
                      ? 'Add your first product to get started.'
                      : 'Try a different search or filter.'
                  }
                />
              }
            />
          </Card>
        </TabsContent>

        <TabsContent value="movements">
          <Card className="shadow-sm">
            <div className="p-3 border-b border-border flex items-center justify-between gap-3">
              <div>
                <h3
                  className="text-sm font-semibold"
                  style={{ fontFamily: 'Sora, sans-serif' }}
                >
                  Recent Stock Movements
                </h3>
                <p className="text-xs text-muted-foreground">
                  Receipts, sales, and adjustments across this branch
                </p>
              </div>
              {stockMovements.length > 0 && (
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {stockMovements.length} recent
                </span>
              )}
            </div>
            <DataTable
              columns={stockMovementColumns}
              data={stockMovements}
              total={stockMovements.length}
              page={1}
              pageSize={Math.max(stockMovements.length, 1)}
              sorting={movementSorting}
              onSortingChange={setMovementSorting}
              onPageChange={() => {}}
              isLoading={procurementPending}
              showPagination={false}
              emptyState={
                <DataTableEmptyState
                  title="No movement history yet"
                  description="Receipts, sales, and adjustments will appear here."
                />
              }
            />
          </Card>
        </TabsContent>

        <TabsContent value="reorder" className="space-y-4">
          <Card className="shadow-sm">
            <div className="p-3 border-b border-border">
              <h3
                className="text-sm font-semibold"
                style={{ fontFamily: 'Sora, sans-serif' }}
              >
                Products to Reorder
              </h3>
              <p className="text-xs text-muted-foreground">
                {reorderItems.length} item{reorderItems.length === 1 ? '' : 's'}{' '}
                at or below their reorder point
              </p>
            </div>
            <DataTable
              columns={reorderColumns}
              data={reorderItems}
              total={reorderItems.length}
              page={1}
              pageSize={Math.max(reorderItems.length, 1)}
              sorting={reorderSorting}
              onSortingChange={setReorderSorting}
              onPageChange={() => {}}
              isLoading={procurementPending}
              showPagination={false}
              emptyState={
                <DataTableEmptyState
                  icon={CheckCircle2}
                  title="Nothing to reorder"
                  description="All products are above their reorder point."
                />
              }
            />
          </Card>

          <Card className="shadow-sm">
            <div className="p-3 border-b border-border">
              <h3
                className="text-sm font-semibold"
                style={{ fontFamily: 'Sora, sans-serif' }}
              >
                Purchase Orders
              </h3>
              <p className="text-xs text-muted-foreground">
                Supplier orders raised from this branch
              </p>
            </div>
            <DataTable
              columns={purchaseOrderColumns}
              data={purchaseOrders}
              total={purchaseOrders.length}
              page={1}
              pageSize={Math.max(purchaseOrders.length, 1)}
              sorting={purchaseOrderSorting}
              onSortingChange={setPurchaseOrderSorting}
              onPageChange={() => {}}
              isLoading={procurementPending}
              showPagination={false}
              emptyState={
                <DataTableEmptyState
                  icon={Truck}
                  title="No purchase orders yet"
                  description="Raise one from a reorder suggestion above."
                />
              }
            />
          </Card>
        </TabsContent>

        <TabsContent value="transfers">
          <Card className="shadow-sm">
            <div className="p-3 border-b border-border flex items-center justify-between gap-3">
              <div>
                <h3
                  className="text-sm font-semibold"
                  style={{ fontFamily: 'Sora, sans-serif' }}
                >
                  Inter-Branch Transfers
                </h3>
                <p className="text-xs text-muted-foreground">
                  Move stock between branches and receive it at the destination
                </p>
              </div>
              <Button
                size="sm"
                className="h-8 text-xs"
                style={{ background: '#2d8a9e', color: 'white' }}
                onClick={() => setTransferOpen(true)}
              >
                <ArrowLeftRight className="w-3 h-3 mr-1" /> New Transfer
              </Button>
            </div>
            <DataTable
              columns={transferColumns}
              data={transfers}
              total={transfers.length}
              page={1}
              pageSize={Math.max(transfers.length, 1)}
              sorting={transferSorting}
              onSortingChange={setTransferSorting}
              onPageChange={() => {}}
              isLoading={transfersPending}
              showPagination={false}
              emptyState={
                <DataTableEmptyState
                  icon={ArrowLeftRight}
                  title="No transfers yet"
                  description="Send stock to another branch to see it here."
                />
              }
            />
          </Card>
        </TabsContent>
      </Tabs>

      <AddProductModal
        open={addProductOpen}
        onClose={() => setAddProductOpen(false)}
      />
      <EditProductModal
        key={editProduct?.id ?? 'edit'}
        open={!!editProduct}
        onClose={() => setEditProduct(null)}
        item={editProduct}
      />
      <AdjustStockModal
        key={adjustStockItem?.id ?? 'adjust'}
        open={!!adjustStockItem}
        onClose={() => setAdjustStockItem(null)}
        item={adjustStockItem}
      />
      <DeleteProductModal
        open={!!deleteItem}
        onClose={() => setDeleteItem(null)}
        item={deleteItem}
      />
      <CreatePurchaseOrderModal
        open={!!purchaseOrderItem}
        onClose={() => setPurchaseOrderItem(null)}
        item={purchaseOrderItem}
      />
      <RecordCountModal
        key={recordCountItem?.id ?? 'count'}
        open={!!recordCountItem}
        onClose={() => setRecordCountItem(null)}
        item={recordCountItem}
      />
      <NewTransferModal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
      />
    </AppLayout>
  )
}

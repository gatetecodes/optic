import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { FlaskConical, Plus, Search } from 'lucide-react'

import AppLayout from '@/components/AppLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LabCard } from '@/features/lab-tracker/components/lab-card'
import { NewLabOrderModal } from '@/features/lab-tracker/components/new-lab-order-modal'
import { labColumns, type Stage } from '@/features/lab-tracker/types'
import {
  LAB_STAGES,
  listLabOrders,
  type LabOrderItem,
} from '#/verticals/optical/lab/server/list-lab-orders'
import { updateLabStage } from '#/verticals/optical/lab/server/lab-mutations'

const labTrackerRouteApi = getRouteApi('/lab-tracker')

export default function LabTracker() {
  const navigate = useNavigate({ from: '/lab-tracker' })
  const query = labTrackerRouteApi.useSearch()
  const [newLabOrderOpen, setNewLabOrderOpen] = useState(false)
  const [orders, setOrders] = useState<LabOrderItem[]>([])

  const queryClient = useQueryClient()
  const { data: fetched, isPending } = useQuery({
    queryKey: ['lab-orders', query],
    queryFn: () => listLabOrders({ data: query }),
  })

  useEffect(() => {
    setOrders(fetched?.rows ?? [])
  }, [fetched])

  const moveOrder = (id: string, newStage: Stage) => {
    setOrders((previous) =>
      previous.map((order) =>
        order.id === id ? { ...order, status: newStage } : order,
      ),
    )
    void updateLabStage({ data: { id, status: newStage } }).then(() =>
      queryClient.invalidateQueries({ queryKey: ['lab-orders'] }),
    )
  }

  const totals = labColumns.reduce((accumulator, column) => {
    accumulator[column.id] = orders.filter(
      (order) => order.status === column.id,
    ).length
    return accumulator
  }, {} as Record<Stage, number>)

  return (
    <AppLayout
      title="Lab Tracker"
      subtitle="Optical lab work-order pipeline — Kanban"
    >
      <div className="flex items-center gap-4 mb-4 overflow-x-auto pb-1">
        {labColumns.map((column) => {
          const Icon = column.icon
          return (
            <div
              key={column.id}
              className="flex items-center gap-2 px-3 py-2 rounded-xl flex-shrink-0"
              style={{
                background: column.bg,
                border: `1px solid ${column.color}22`,
              }}
            >
              <Icon className="w-3.5 h-3.5" style={{ color: column.color }} />
              <span className="text-xs font-semibold" style={{ color: column.color }}>
                {column.label}
              </span>
              <span
                className="text-xs font-bold px-1.5 py-0.5 rounded-full"
                style={{
                  background: `${column.color}22`,
                  color: column.color,
                }}
              >
                {totals[column.id]}
              </span>
            </div>
          )
        })}

        <div className="ml-auto flex gap-2 flex-shrink-0 flex-wrap justify-end">
          <div className="relative w-56 max-w-full">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search lab orders..."
              className="h-8 pl-8 text-xs"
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
          <Select
            value={query.status}
            onValueChange={(value) =>
              navigate({
                search: (previous) => ({
                  ...previous,
                  page: 1,
                  status: value as typeof previous.status,
                }),
              })
            }
          >
            <SelectTrigger className="h-8 w-[150px] text-xs">
              <SelectValue placeholder="All stages" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">
                All stages
              </SelectItem>
              {LAB_STAGES.map((stage) => (
                <SelectItem key={stage.key} value={stage.key} className="text-xs">
                  {stage.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={query.priority}
            onValueChange={(value) =>
              navigate({
                search: (previous) => ({
                  ...previous,
                  page: 1,
                  priority: value as typeof previous.priority,
                }),
              })
            }
          >
            <SelectTrigger className="h-8 w-[120px] text-xs">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">
                All priority
              </SelectItem>
              <SelectItem value="normal" className="text-xs">
                Normal
              </SelectItem>
              <SelectItem value="rush" className="text-xs">
                Rush
              </SelectItem>
              <SelectItem value="urgent" className="text-xs">
                Urgent
              </SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={query.due}
            onValueChange={(value) =>
              navigate({
                search: (previous) => ({
                  ...previous,
                  page: 1,
                  due: value as typeof previous.due,
                }),
              })
            }
          >
            <SelectTrigger className="h-8 w-[120px] text-xs">
              <SelectValue placeholder="Due" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">
                All due dates
              </SelectItem>
              <SelectItem value="overdue" className="text-xs">
                Overdue
              </SelectItem>
              <SelectItem value="today" className="text-xs">
                Due today
              </SelectItem>
              <SelectItem value="upcoming" className="text-xs">
                Upcoming
              </SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={query.sortBy}
            onValueChange={(value) =>
              navigate({
                search: (previous) => ({
                  ...previous,
                  page: 1,
                  sortBy: value as typeof previous.sortBy,
                }),
              })
            }
          >
            <SelectTrigger className="h-8 w-[120px] text-xs">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="dueDate" className="text-xs">
                Due date
              </SelectItem>
              <SelectItem value="patient" className="text-xs">
                Patient
              </SelectItem>
              <SelectItem value="priority" className="text-xs">
                Priority
              </SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={query.sortDirection}
            onValueChange={(value) =>
              navigate({
                search: (previous) => ({
                  ...previous,
                  page: 1,
                  sortDirection: value as typeof previous.sortDirection,
                }),
              })
            }
          >
            <SelectTrigger className="h-8 w-[100px] text-xs">
              <SelectValue placeholder="Order" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="asc" className="text-xs">
                Ascending
              </SelectItem>
              <SelectItem value="desc" className="text-xs">
                Descending
              </SelectItem>
            </SelectContent>
          </Select>
          <Button
            size="sm"
            className="h-8 text-xs"
            style={{ background: '#2d8a9e', color: 'white' }}
            onClick={() => setNewLabOrderOpen(true)}
          >
            <Plus className="w-3 h-3 mr-1" /> New Lab Order
          </Button>
        </div>
      </div>

      {isPending ? (
        <div className="py-20 text-center text-sm text-muted-foreground">
          Loading lab orders…
        </div>
      ) : orders.length === 0 ? (
        <div className="py-20 flex flex-col items-center text-center">
          <FlaskConical className="w-10 h-10 text-muted-foreground/40 mb-3" />
          <p className="text-base font-semibold text-foreground">
            No lab orders yet
          </p>
          <p className="text-sm text-muted-foreground">
            Made-to-order sales will create lab work items here.
          </p>
        </div>
      ) : (
        <div
          className="flex gap-3 overflow-x-auto pb-4"
          style={{ minHeight: 'calc(100vh - 280px)' }}
        >
          {labColumns.map((column) => {
            const Icon = column.icon
            const columnOrders = orders.filter(
              (order) => order.status === column.id,
            )

            return (
              <div key={column.id} className="flex-shrink-0 w-64 xl:w-72 flex flex-col">
                <div
                  className="flex items-center gap-2 px-3 py-2.5 rounded-t-xl"
                  style={{
                    background: column.bg,
                    border: `1px solid ${column.color}22`,
                    borderBottom: 'none',
                  }}
                >
                  <div
                    className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: `${column.color}22` }}
                  >
                    <Icon className="w-3.5 h-3.5" style={{ color: column.color }} />
                  </div>
                  <span className="text-xs font-bold" style={{ color: column.color }}>
                    {column.label}
                  </span>
                  <span
                    className="ml-auto text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center"
                    style={{ background: column.color, color: 'white' }}
                  >
                    {totals[column.id]}
                  </span>
                </div>

                <div
                  className="flex-1 rounded-b-xl p-2 space-y-2 overflow-y-auto"
                  style={{
                    background: '#f8fafc',
                    border: `1px solid ${column.color}22`,
                    borderTop: 'none',
                    minHeight: '400px',
                  }}
                >
                  {columnOrders.map((order) => (
                    <LabCard key={order.id} order={order} onMove={moveOrder} />
                  ))}

                  {columnOrders.length === 0 && (
                    <div className="py-8 text-center text-xs text-muted-foreground opacity-60">
                      <FlaskConical className="w-6 h-6 mx-auto mb-2 opacity-30" />
                      No orders here
                    </div>
                  )}

                  {column.id !== 'DELIVERED' && (
                    <button
                      onClick={() => setNewLabOrderOpen(true)}
                      className="w-full py-2 text-xs rounded-lg border border-dashed border-border text-muted-foreground hover:text-foreground hover:border-[#2d8a9e] transition-colors flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add order
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <NewLabOrderModal
        open={newLabOrderOpen}
        onClose={() => setNewLabOrderOpen(false)}
      />
    </AppLayout>
  )
}

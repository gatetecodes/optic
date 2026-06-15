import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  Minus,
  Package,
  Plus,
  Receipt,
  ScanLine,
  Search,
  Shield,
  ShoppingCart,
  Tag,
  Trash2,
  User,
} from 'lucide-react'

import AppLayout from '@/components/AppLayout'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CurrencyAmount } from '@/components/ui/currency-amount'
import { DataTablePagination } from '@/components/ui/data-table-pagination'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NumberInput } from '@/components/ui/number-input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { CashDrawerModal } from '@/features/pos/components/cash-drawer-modal'
import { ChangePatientModal } from '@/features/pos/components/change-patient-modal'
import { OpticalConfiguratorModal } from '@/features/pos/components/optical-configurator-modal'
import {
  isOpticalCatalogProduct,
  requiresOpticalMeasurements,
  toCatalogProduct,
} from '@/features/pos/types'
import type { CartItem, CatalogProduct, PaymentMethod } from '@/features/pos/types'
import { cn } from '@/lib/utils'
import { getPosCustomerById, listPosProducts } from '#/platform/catalog/server/pos-data'
import { getCustomerDetail } from '#/platform/customers/server/list-customers'
import type { PosCustomer } from '#/platform/catalog/server/pos-data'
import {
  calculateOrderAmounts,
  resolveCapturedAmount,
  resolveOutstandingBalance,
} from '#/platform/sales/lib/order-pricing'
import {
  confirmOrder,
  createQuote,
  createSale,
} from '#/platform/sales/server/checkout'
import type { OpticalBundleDraftState } from '@/features/pos/components/optical-configurator-modal'
import { recordMeasurement } from '#/verticals/optical/measurements/server/measurement-mutations'
import { createPrescription } from '#/verticals/optical/prescriptions/server/prescription-mutations'
import type { PrescriptionFormValues } from '@/features/customers/types'

const posRouteApi = getRouteApi('/pos')

export default function POS() {
  const navigate = useNavigate({ from: '/pos' })
  const query = posRouteApi.useSearch()
  const [cart, setCart] = useState<CartItem[]>([])
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [changePatientOpen, setChangePatientOpen] = useState(false)
  const [cashDrawerOpen, setCashDrawerOpen] = useState(false)
  const [opticalConfiguratorOpen, setOpticalConfiguratorOpen] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash')
  const [cashAmount, setCashAmount] = useState('')
  const [insuranceAmount, setInsuranceAmount] = useState('120000')
  const [processing, setProcessing] = useState(false)
  const [quoteSaving, setQuoteSaving] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [paymentResult, setPaymentResult] = useState<{
    orderId: string
    orderNumber: string
    capturedAmount: number
    balanceAmount: number
  } | null>(null)
  const [payError, setPayError] = useState<string | null>(null)
  const [quoteError, setQuoteError] = useState<string | null>(null)
  const [activeQuote, setActiveQuote] = useState<{
    orderId: string
    orderNumber: string
  } | null>(null)
  const [selectedCustomer, setSelectedCustomer] = useState<PosCustomer | null>(
    null,
  )
  const [opticalBundle, setOpticalBundle] = useState<OpticalBundleDraftState | null>(null)
  const queryClient = useQueryClient()

  const { data: catalogData, isPending } = useQuery({
    queryKey: ['pos-products', query],
    queryFn: () => listPosProducts({ data: query }),
  })
  const catalog = (catalogData?.rows ?? []).map(toCatalogProduct)
  const { data: customerDetail } = useQuery({
    queryKey: ['pos-customer-detail', selectedCustomer?.id ?? null],
    queryFn: () => getCustomerDetail({ data: { customerId: selectedCustomer!.id } }),
    enabled: !!selectedCustomer,
  })

  const { data: preloadedCustomer } = useQuery({
    queryKey: ['pos-customer-by-id', query.customerId],
    queryFn: () => getPosCustomerById({ data: { id: query.customerId! } }),
    enabled: !!query.customerId,
  })

  useEffect(() => {
    if (preloadedCustomer && !selectedCustomer) {
      setSelectedCustomer(preloadedCustomer)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preloadedCustomer])

  const addToCart = (product: CatalogProduct) => {
    setCart((previous) => {
      const existing = previous.find((item) => item.id === product.id)
      if (existing) {
        return previous.map((item) =>
          item.id === product.id ? { ...item, qty: item.qty + 1 } : item,
        )
      }
      return [
        ...previous,
        {
          id: product.id,
          name: product.name,
          price: product.price,
          qty: 1,
          sku: product.sku,
          category: product.category,
          productType: product.productType,
          prescriptionPolicy: product.prescriptionPolicy,
          opticalMetadata: product.opticalMetadata,
        },
      ]
    })
  }

  const updateQty = (id: string, delta: number) => {
    setCart((previous) =>
      previous
        .map((item) =>
          item.id === id ? { ...item, qty: item.qty + delta } : item,
        )
        .filter((item) => item.qty > 0),
    )
  }

  const removeFromCart = (id: string) =>
    setCart((previous) => previous.filter((item) => item.id !== id))

  const cartSignature = useMemo(
    () => cart.map((item) => `${item.id}:${item.qty}`).join('|'),
    [cart],
  )

  useEffect(() => {
    setActiveQuote(null)
    setQuoteError(null)
    setOpticalBundle(null)
  }, [cartSignature, selectedCustomer?.id])

  const opticalCartItems = useMemo(
    () => cart.filter((item) => isOpticalCatalogProduct(item)),
    [cart],
  )
  const opticalConfigRequired = opticalCartItems.length > 0
  const opticalPrescriptionRequired = opticalCartItems.some(
    (item) => item.prescriptionPolicy === 'REQUIRED',
  )
  const opticalMeasurementsRequired = opticalCartItems.some((item) =>
    requiresOpticalMeasurements(item),
  )
  const opticalBundleReady =
    !opticalConfigRequired ||
    (!!selectedCustomer &&
      !!opticalBundle &&
      (!opticalPrescriptionRequired || !!opticalBundle.prescriptionId) &&
      (!opticalMeasurementsRequired || opticalBundle.measurementIds.length > 0))

  const { subtotal, discount, tax: vat, total } = calculateOrderAmounts(
    cart.reduce((sum, item) => sum + item.price * item.qty, 0),
  )

  const insuranceCovered = parseFloat(insuranceAmount) || 0
  const cashPaid = parseFloat(cashAmount) || 0
  const capturedAmount = resolveCapturedAmount({
    paymentMethod,
    total,
    cashReceived: cashPaid,
    insuranceCovered,
  })
  const remaining = resolveOutstandingBalance(total, capturedAmount)

  const handleCreateQuote = async () => {
    if (!selectedCustomer) {
      setQuoteError('Select a customer before saving a proforma.')
      return
    }

    setQuoteSaving(true)
    setQuoteError(null)

    try {
      const result = await createQuote({
        data: {
          customerId: selectedCustomer.id,
          items: cart.map((item) => ({ productId: item.id, qty: item.qty })),
          opticalBundle: opticalBundle ?? undefined,
        },
      })

      setActiveQuote({
        orderId: result.id,
        orderNumber: result.orderNumber,
      })
    } catch (error) {
      setQuoteError(
        error instanceof Error ? error.message : 'Could not save proforma.',
      )
    } finally {
      setQuoteSaving(false)
    }
  }

  const handleProcessPayment = async () => {
    if (!selectedCustomer) {
      setPayError('Select a customer before checking out.')
      return
    }
    setProcessing(true)
    setPayError(null)
    try {
      const result = activeQuote
        ? await confirmOrder({
            data: {
              orderId: activeQuote.orderId,
              paymentMethod,
              capturedAmount,
            },
          })
        : await createSale({
            data: {
              customerId: selectedCustomer.id,
              paymentMethod,
              capturedAmount,
              items: cart.map((item) => ({
                productId: item.id,
                qty: item.qty,
              })),
              opticalBundle: opticalBundle ?? undefined,
            },
          })
      setPaymentResult({
        orderId: result.orderId,
        orderNumber: result.orderNumber,
        capturedAmount: result.capturedAmount,
        balanceAmount: result.balanceAmount,
      })
      setCompleted(true)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['pos-products'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-data'] }),
      ])
      setTimeout(() => {
        // setCompleted(false)
        // setPaymentOpen(false)
        setCart([])
        setPaymentResult(null)
        setActiveQuote(null)
        setOpticalBundle(null)
      }, 2500)
    } catch (error) {
      setPayError(
        error instanceof Error
          ? error.message
          : 'Payment could not be processed.',
      )
    } finally {
      setProcessing(false)
    }
  }

  const payMethods: {
    id: PaymentMethod
    label: string
    icon: typeof CreditCard
  }[] = [
    { id: 'cash', label: 'Cash', icon: Banknote },
    { id: 'momo', label: 'MoMo Pay', icon: Banknote },
    { id: 'card', label: 'Visa/MC', icon: CreditCard },
    { id: 'insurance', label: 'Insurance', icon: Shield },
  ]

  const handleSavePaperPrescription = async (rx: PrescriptionFormValues) => {
    if (!selectedCustomer) return

    const formatEyeField = (
      eye: unknown,
      field: 'sph' | 'cyl' | 'axis' | 'add' | 'pd',
    ) => {
      const value = (eye ?? {}) as {
        sph?: unknown
        cyl?: unknown
        axis?: unknown
        add?: unknown
        pd?: unknown
      }

      return value[field] === undefined || value[field] === null
        ? '—'
        : String(value[field])
    }

    const created = await createPrescription({
      data: {
        customerId: selectedCustomer.id,
        effectiveDate: new Date().toISOString(),
        sourceType: 'PAPER',
        leftEye: {
          sph: rx.os_sph,
          cyl: rx.os_cyl,
          axis: rx.os_axis,
          add: rx.os_add,
          pd: rx.pd,
        },
        rightEye: {
          sph: rx.od_sph,
          cyl: rx.od_cyl,
          axis: rx.od_axis,
          add: rx.od_add,
          pd: rx.pd,
        },
      },
    })

    await queryClient.invalidateQueries({
      queryKey: ['pos-customer-detail', selectedCustomer.id],
    })

    return {
      id: created.id,
      version: created.version,
      date: created.effectiveDate.toISOString(),
      expiresAt: null,
      sourceType: created.sourceType,
      notes: created.notes,
      od_sph: formatEyeField(created.rightEye, 'sph'),
      od_cyl: formatEyeField(created.rightEye, 'cyl'),
      od_axis: formatEyeField(created.rightEye, 'axis'),
      od_add: formatEyeField(created.rightEye, 'add'),
      os_sph: formatEyeField(created.leftEye, 'sph'),
      os_cyl: formatEyeField(created.leftEye, 'cyl'),
      os_axis: formatEyeField(created.leftEye, 'axis'),
      os_add: formatEyeField(created.leftEye, 'add'),
      pd: formatEyeField(created.rightEye, 'pd'),
      attachment: null,
    }
  }

  const handleCapturePd = async (od: string, os: string) => {
    if (!selectedCustomer) return

    const hasBilateral = od.trim() && os.trim()
    await recordMeasurement({
      data: {
        customerId: selectedCustomer.id,
        measurementType: hasBilateral ? 'MONO_PD' : 'PD',
        values: hasBilateral ? { od: od.trim(), os: os.trim() } : { pd: (od.trim() || os.trim()) },
      },
    })

    await queryClient.invalidateQueries({
      queryKey: ['pos-customer-detail', selectedCustomer.id],
    })
  }

  return (
    <AppLayout title="Point of Sale" subtitle="Browse products and check out">
      <div className="flex flex-col lg:flex-row gap-4 h-full min-h-0">
        <div className="flex-1 min-w-0 flex flex-col gap-4">
          <Card className="shadow-sm">
            <CardContent className="p-3 flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <Avatar className="w-8 h-8 flex-shrink-0">
                  <AvatarFallback
                    style={{ background: 'rgba(45,138,158,0.15)' }}
                    className="text-xs"
                  >
                    {selectedCustomer ? (
                      <span
                        style={{ color: '#2d8a9e' }}
                        className="text-xs font-semibold"
                      >
                        {selectedCustomer.initials}
                      </span>
                    ) : (
                      <User className="w-4 h-4" style={{ color: '#2d8a9e' }} />
                    )}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {selectedCustomer?.name ?? 'Walk-in customer'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {selectedCustomer
                      ? opticalConfigRequired
                        ? opticalBundleReady
                          ? 'Optical bundle ready for checkout'
                          : 'Optical bundle needs review'
                        : 'Customer attached to this sale'
                      : 'No customer attached'}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setChangePatientOpen(true)}
                >
                  <User className="w-3 h-3 mr-1" /> Change Customer
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setCashDrawerOpen(true)}
                >
                  <Banknote className="w-3 h-3 mr-1" /> Cash Drawer
                </Button>
                <Button variant="outline" size="sm" className="h-8 text-xs">
                  <ScanLine className="w-3 h-3 mr-1" /> Scan
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search products by name or SKU..."
                className="pl-10 h-10"
                value={query.search}
                onChange={(event) => {
                  const nextSearch = event.target.value
                  void navigate({
                    search: (previous) => ({
                      ...previous,
                      search: nextSearch,
                      page: 1,
                    }),
                  })
                }}
              />
            </div>
            <div className="flex gap-2">
              <Select
                value={query.category}
                onValueChange={(value) => {
                  void navigate({
                    search: (previous) => ({
                      ...previous,
                      category: value,
                      page: 1,
                    }),
                  })
                }}
              >
                <SelectTrigger className="h-10 text-sm w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[
                    'All',
                    'Frames',
                    'Lenses',
                    'Contact Lenses',
                    'Accessories',
                  ].map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={query.availability}
                onValueChange={(value) => {
                  void navigate({
                    search: (previous) => ({
                      ...previous,
                      availability: value as typeof previous.availability,
                      page: 1,
                    }),
                  })
                }}
              >
                <SelectTrigger className="h-10 text-sm w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All stock</SelectItem>
                  <SelectItem value="in_stock">In stock</SelectItem>
                  <SelectItem value="out_of_stock">Out of stock</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={query.sortBy}
                onValueChange={(value) => {
                  void navigate({
                    search: (previous) => ({
                      ...previous,
                      page: 1,
                      sortBy: value as typeof previous.sortBy,
                    }),
                  })
                }}
              >
                <SelectTrigger className="h-10 text-sm w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="name">Name</SelectItem>
                  <SelectItem value="price">Price</SelectItem>
                  <SelectItem value="stock">Stock</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={query.sortDirection}
                onValueChange={(value) => {
                  void navigate({
                    search: (previous) => ({
                      ...previous,
                      page: 1,
                      sortDirection: value as typeof previous.sortDirection,
                    }),
                  })
                }}
              >
                <SelectTrigger className="h-10 text-sm w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">Ascending</SelectItem>
                  <SelectItem value="desc">Descending</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {isPending ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              Loading products…
            </div>
          ) : catalog.length === 0 ? (
            <div className="py-16 flex flex-col items-center text-center">
              <Package className="w-10 h-10 text-muted-foreground/40 mb-2" />
              <p className="text-sm font-medium text-foreground">
                {(catalogData?.total ?? 0) === 0
                  ? 'No products available'
                  : 'No matches'}
              </p>
              <p className="text-xs text-muted-foreground">
                {(catalogData?.total ?? 0) === 0
                  ? 'Add products in Inventory to sell them here.'
                  : 'Try a different search.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 overflow-y-auto">
              {catalog.map((product) => {
                const inCart = cart.find((item) => item.id === product.id)
                return (
                  <Card
                    key={product.id}
                    onClick={() => {
                      if (product.stock > 0) addToCart(product)
                    }}
                    className={cn(
                      'shadow-sm hover:shadow-sm transition-all',
                      product.stock <= 0
                        ? 'opacity-60 cursor-not-allowed'
                        : 'cursor-pointer',
                    )}
                    style={inCart ? { boxShadow: 'inset 0 0 0 2px #2d8a9e' } : {}}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-start gap-3">
                        <div className="w-14 h-14 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0 bg-muted">
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package className="w-6 h-6 text-muted-foreground/50" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-1">
                            <p className="text-xs font-semibold text-foreground leading-tight line-clamp-2">
                              {product.name}
                            </p>
                            {inCart && (
                              <Badge
                                className="text-[10px] flex-shrink-0 px-1.5 size-5 flex items-center justify-center"
                                style={{
                                  background: '#2d8a9e',
                                  color: 'white',
                                  border: 'none',
                                }}
                              >
                                {inCart.qty}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground font-mono mt-0.5">
                            {product.sku}
                          </p>
                          <div className="flex items-center justify-between mt-2">
                            <div>
                              <span
                                className="text-sm font-bold"
                                style={{
                                  color: '#0c2340',
                                  fontFamily: 'Sora, sans-serif',
                                }}
                              >
                                <CurrencyAmount
                                  amount={product.price}
                                  amountClassName="font-bold"
                                />
                              </span>
                              <span className="text-xs text-muted-foreground ml-1">
                                ({product.stock} in stock)
                              </span>
                            </div>
                            <Button
                              size="sm"
                              className="h-7 w-7 p-0 rounded-lg"
                              onClick={(event) => {
                                event.stopPropagation()
                                addToCart(product)
                              }}
                              disabled={product.stock === 0}
                              style={{ background: '#2d8a9e', color: 'white' }}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
          {!isPending ? (
            <DataTablePagination
              page={catalogData?.page ?? query.page}
              pageSize={catalogData?.pageSize ?? query.pageSize}
              total={catalogData?.total ?? 0}
              onPageChange={(page) => {
                void navigate({
                  search: (previous) => ({
                    ...previous,
                    page,
                  }),
                })
              }}
            />
          ) : null}
        </div>

        <div className="w-full lg:w-80 xl:w-96 flex-shrink-0 flex flex-col">
          <Card className="shadow-sm flex flex-col h-full min-h-0 max-h-[calc(100vh-120px)] sticky top-0">
            <CardHeader className="pb-2 flex-shrink-0">
              <div className="flex items-center justify-between">
                <CardTitle
                  className="text-sm font-semibold flex items-center gap-2"
                  style={{ fontFamily: 'Sora, sans-serif' }}
                >
                  <ShoppingCart className="w-4 h-4" style={{ color: '#2d8a9e' }} />
                  Order Summary
                </CardTitle>
                <Badge variant="secondary" className="text-xs">
                  {cart.length} items
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">New sale</p>
              {activeQuote && (
                <p
                  className="mt-1 text-xs font-semibold"
                  style={{ color: '#2d8a9e' }}
                >
                  Proforma {activeQuote.orderNumber} ready to convert
                </p>
              )}
              {opticalConfigRequired && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge className="text-[10px] border-0" style={{ background: 'rgba(45,138,158,0.12)', color: '#1a4a6e' }}>
                    {opticalCartItems.length} optical lines
                  </Badge>
                  <Badge className="text-[10px] border-0" style={{ background: opticalBundleReady ? 'rgba(34,197,94,0.12)' : 'rgba(245,158,11,0.14)', color: opticalBundleReady ? '#15803d' : '#b45309' }}>
                    {opticalBundleReady ? 'Bundle ready' : 'Bundle incomplete'}
                  </Badge>
                </div>
              )}
            </CardHeader>

            <div className="flex-1 overflow-y-auto px-4 space-y-2 min-h-0">
              {cart.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground text-xs">
                  <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  No items added yet
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 py-2 border-b border-border last:border-0"
                  >
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 bg-muted">
                      <Package className="w-4 h-4 text-muted-foreground/50" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        <CurrencyAmount amount={item.price} /> each
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => updateQty(item.id, -1)}
                        className="w-6 h-6 rounded border border-border flex items-center justify-center hover:bg-muted transition-colors"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold">
                        {item.qty}
                      </span>
                      <button
                        onClick={() => updateQty(item.id, 1)}
                        className="w-6 h-6 rounded border border-border flex items-center justify-center hover:bg-muted transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="text-sm font-semibold text-foreground w-20 text-right flex-shrink-0">
                      <CurrencyAmount
                        amount={item.price * item.qty}
                        amountClassName="font-semibold"
                      />
                    </div>
                    <button
                      onClick={() => removeFromCart(item.id)}
                      className="text-muted-foreground hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}

              {opticalConfigRequired && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">Optical Bundle</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {opticalPrescriptionRequired
                          ? opticalBundle?.prescriptionId
                            ? 'Prescription attached'
                            : 'Prescription required'
                          : 'Prescription optional'}
                        {' · '}
                        {opticalMeasurementsRequired
                          ? opticalBundle?.measurementIds.length
                            ? `${opticalBundle.measurementIds.length} measurements linked`
                            : 'Measurements required'
                          : 'Measurements optional'}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => setOpticalConfiguratorOpen(true)}
                      disabled={!selectedCustomer}
                      style={opticalBundleReady
                        ? { borderColor: '#16a34a', color: '#15803d' }
                        : { borderColor: '#d97706', color: '#b45309' }
                      }
                    >
                      {opticalBundleReady
                        ? <><CheckCircle2 className="mr-1 h-3 w-3" /> Configured</>
                        : <><AlertCircle className="mr-1 h-3 w-3" /> Configure</>
                      }
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-border flex-shrink-0 space-y-2">
              <div className="flex items-center gap-2 mb-2">
                <Input placeholder="Discount code..." className="h-8 text-xs flex-1" />
                <Button variant="outline" size="sm" className="h-8 text-xs">
                  <Tag className="w-3 h-3 mr-1" /> Apply
                </Button>
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-xs">Subtotal</span>
                  <span className="font-medium text-xs">
                    <CurrencyAmount
                      amount={subtotal}
                      amountClassName="font-medium"
                    />
                  </span>
                </div>
                {discount > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-xs" style={{ color: '#22c55e' }}>
                      Discount
                    </span>
                    <span
                      className="text-xs font-medium"
                      style={{ color: '#22c55e' }}
                    >
                      <CurrencyAmount
                        amount={discount}
                        prefix="-"
                        amountClassName="font-medium"
                      />
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-xs">VAT Included (18%)</span>
                  <span className="font-medium text-xs">
                    <CurrencyAmount amount={vat} amountClassName="font-medium" />
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between pt-1">
                  <span className="font-bold text-sm" style={{ color: '#0c2340' }}>
                    Grand Total
                  </span>
                  <span
                    className="font-bold text-base"
                    style={{ color: '#0c2340', fontFamily: 'Sora, sans-serif' }}
                  >
                    <CurrencyAmount amount={total} amountClassName="font-bold" />
                  </span>
                </div>
              </div>

              {quoteError && <p className="text-xs text-red-600">{quoteError}</p>}

              <div className="flex gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 h-9 text-xs"
                  onClick={handleCreateQuote}
                  disabled={
                    cart.length === 0 ||
                    !selectedCustomer ||
                    quoteSaving ||
                    !!activeQuote ||
                    !opticalBundleReady
                  }
                >
                  {quoteSaving ? (
                    <>
                      <Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...
                    </>
                  ) : activeQuote ? (
                    <>
                      <CheckCircle2 className="w-3 h-3 mr-1" /> Proforma Saved
                    </>
                  ) : (
                    <>
                      <Receipt className="w-3 h-3 mr-1" /> Proforma
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  className="flex-1 h-9 text-xs font-semibold"
                  onClick={() => {
                    setPayError(null)
                    setPaymentOpen(true)
                  }}
                  disabled={cart.length === 0 || !selectedCustomer || !opticalBundleReady}
                  style={{ background: '#1a4a6e', color: 'white' }}
                  title={!selectedCustomer ? 'Select a customer first' : undefined}
                >
                  <CreditCard className="w-3 h-3 mr-1" /> Checkout
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: 'Sora, sans-serif' }}>
              {completed ? 'Payment Successful!' : 'Process Payment'}
            </DialogTitle>
          </DialogHeader>

          {completed ? (
            <div className="py-8 flex flex-col items-center gap-4">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center"
                style={{ background: 'rgba(34,197,94,0.1)' }}
              >
                <CheckCircle2 className="w-8 h-8" style={{ color: '#22c55e' }} />
              </div>
              <div className="text-center">
                <p className="font-semibold text-foreground mb-1">
                  {paymentResult?.balanceAmount ? (
                    <>
                      Deposit of{' '}
                      <CurrencyAmount
                        amount={paymentResult.capturedAmount}
                        amountClassName="font-semibold"
                      />{' '}
                      received
                    </>
                  ) : (
                    <>
                      Payment of{' '}
                      <CurrencyAmount
                        amount={paymentResult?.capturedAmount ?? total}
                        amountClassName="font-semibold"
                      />{' '}
                      received
                    </>
                  )}
                </p>
                {paymentResult?.orderNumber && (
                  <p
                    className="text-xs font-semibold mb-0.5"
                    style={{ color: '#2d8a9e' }}
                  >
                    Order {paymentResult.orderNumber}
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  {paymentResult?.balanceAmount ? (
                    <>
                      Balance outstanding:{' '}
                      <CurrencyAmount amount={paymentResult.balanceAmount} />
                    </>
                  ) : (
                    `Receipt sent to ${selectedCustomer?.name ?? 'walk-in customer'}`
                  )}
                </p>
                {paymentResult?.orderId && (
                  <div className="mt-3 flex items-center justify-center gap-2">
                    <a
                      href={`/documents/${paymentResult.orderId}?kind=receipt`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border text-xs font-medium hover:bg-muted transition-colors"
                    >
                      <Receipt className="w-3.5 h-3.5" /> Receipt
                    </a>
                    <a
                      href={`/documents/${paymentResult.orderId}?kind=invoice`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border text-xs font-medium hover:bg-muted transition-colors"
                    >
                      <Receipt className="w-3.5 h-3.5" /> Invoice
                    </a>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className="p-3 rounded-xl"
                style={{
                  background: 'rgba(45,138,158,0.06)',
                  border: '1px solid rgba(45,138,158,0.15)',
                }}
              >
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-muted-foreground">Customer</span>
                  <span className="font-semibold">
                    {selectedCustomer?.name ?? 'Walk-in customer'}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Grand Total</span>
                  <span
                    className="font-bold text-lg"
                    style={{ color: '#0c2340', fontFamily: 'Sora, sans-serif' }}
                  >
                    <CurrencyAmount amount={total} amountClassName="font-bold" />
                  </span>
                </div>
                {activeQuote && (
                  <div className="mt-1 flex justify-between text-sm">
                    <span className="text-muted-foreground">Quote</span>
                    <span className="font-semibold" style={{ color: '#2d8a9e' }}>
                      {activeQuote.orderNumber}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  Payment Method
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {payMethods.map((method) => {
                    const Icon = method.icon
                    const active = paymentMethod === method.id
                    return (
                      <button
                        key={method.id}
                        onClick={() => setPaymentMethod(method.id)}
                        className={cn(
                          'flex flex-col items-center gap-1.5 p-2.5 rounded-xl border-2 transition-all text-xs font-semibold',
                          active
                            ? 'text-white'
                            : 'text-muted-foreground hover:text-foreground border-border hover:border-[#2d8a9e]',
                        )}
                        style={
                          active
                            ? { background: '#2d8a9e', borderColor: '#2d8a9e' }
                            : {}
                        }
                      >
                        <Icon className="w-4 h-4" />
                        {method.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {paymentMethod === 'cash' && (
                <div>
                  <p className="text-xs font-semibold mb-1.5">Cash Received</p>
                  <NumberInput
                    placeholder="0"
                    value={cashAmount}
                    onValueChange={setCashAmount}
                    className="h-10 text-sm font-semibold"
                  />
                  {cashPaid > 0 && cashPaid >= total && (
                    <p className="text-xs mt-1.5" style={{ color: '#22c55e' }}>
                      Change Due:{' '}
                      <CurrencyAmount amount={Math.round(cashPaid - total)} />
                    </p>
                  )}
                </div>
              )}

              {paymentMethod === 'momo' && (
                <div
                  className="p-3 rounded-xl"
                  style={{
                    background: 'rgba(245,158,11,0.07)',
                    border: '1px solid rgba(245,158,11,0.2)',
                  }}
                >
                  <p
                    className="text-xs font-semibold mb-1"
                    style={{ color: '#d97706' }}
                  >
                    Mobile Money (MTN/Airtel)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Send <CurrencyAmount amount={total} /> to:{' '}
                    <span className="font-bold">*182*8*1#</span>
                  </p>
                </div>
              )}

              {paymentMethod === 'insurance' && (
                <div>
                  <p className="text-xs font-semibold mb-1.5">
                    Insurance Amount{' '}
                    <span className="ml-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                      RWF
                    </span>
                  </p>
                  <NumberInput
                    value={insuranceAmount}
                    onValueChange={setInsuranceAmount}
                    className="h-10 text-sm font-semibold"
                  />
                </div>
              )}

              {(paymentMethod === 'insurance' || paymentMethod === 'cash') && (
                <div
                  className="flex items-center justify-between p-3 rounded-xl"
                  style={{
                    background:
                      remaining > 0
                        ? 'rgba(245,158,11,0.08)'
                        : 'rgba(34,197,94,0.08)',
                    border: `1px solid ${
                      remaining > 0
                        ? 'rgba(245,158,11,0.3)'
                        : 'rgba(34,197,94,0.3)'
                    }`,
                  }}
                >
                  <span
                    className="text-xs font-semibold"
                    style={{ color: remaining > 0 ? '#d97706' : '#16a34a' }}
                  >
                    {remaining > 0 ? 'Balance Remaining' : 'Fully Paid'}
                  </span>
                  <span
                    className="text-lg font-bold"
                    style={{
                      color: remaining > 0 ? '#d97706' : '#16a34a',
                      fontFamily: 'Sora, sans-serif',
                    }}
                  >
                    <CurrencyAmount amount={remaining} amountClassName="font-bold" />
                  </span>
                </div>
              )}

              {payError && (
                <p className="text-xs text-red-600 text-center">{payError}</p>
              )}

              <Button
                className="w-full h-11 font-semibold"
                onClick={handleProcessPayment}
                disabled={processing || capturedAmount <= 0}
                style={{ background: '#1a4a6e', color: 'white' }}
              >
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Confirm Payment{' '}
                    <CurrencyAmount
                      amount={capturedAmount}
                      amountClassName="font-semibold"
                    />
                  </>
                )}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ChangePatientModal
        open={changePatientOpen}
        onClose={() => setChangePatientOpen(false)}
        onSelect={setSelectedCustomer}
      />
      <CashDrawerModal
        open={cashDrawerOpen}
        onClose={() => setCashDrawerOpen(false)}
      />
      <OpticalConfiguratorModal
        open={opticalConfiguratorOpen}
        onClose={() => setOpticalConfiguratorOpen(false)}
        opticalItems={opticalCartItems}
        customerDetail={customerDetail ?? undefined}
        measurements={customerDetail?.measurements ?? []}
        requiresMeasurements={opticalMeasurementsRequired}
        requiresPrescription={opticalPrescriptionRequired}
        selectedBundle={opticalBundle}
        saving={quoteSaving || processing}
        onApply={setOpticalBundle}
        onSavePaperPrescription={handleSavePaperPrescription}
        onCapturePd={handleCapturePd}
      />
    </AppLayout>
  )
}

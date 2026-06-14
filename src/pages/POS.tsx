import { useEffect, useMemo, useState } from "react";
import AppLayout from "@/components/AppLayout";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Banknote,
  Shield,
  ShoppingCart,
  CheckCircle2,
  Tag,
  User,
  ScanLine,
  Receipt,
  Package,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listPosProducts,
  searchPosCustomers,
} from "#/platform/catalog/server/pos-data";
import type { PosCustomer, PosProduct } from "#/platform/catalog/server/pos-data";
import {
  calculateOrderAmounts,
  resolveCapturedAmount,
  resolveOutstandingBalance,
} from "#/platform/sales/lib/order-pricing";
import { confirmOrder, createQuote, createSale } from "#/platform/sales/server/checkout";
import {
  getActiveCashSession,
  listCashSessions,
  openCashSession,
  closeCashSession,
} from "#/platform/sales/server/cash-session";

interface CatalogProduct {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  imageUrl: string | null;
}

function toCatalogProduct(p: PosProduct): CatalogProduct {
  return { id: p.id, name: p.name, sku: p.sku, category: p.category, price: p.price, stock: p.inStock, imageUrl: p.imageUrl };
}

type PaymentMethod = "cash" | "card" | "insurance" | "momo";

interface CartItem {
  id: string;
  name: string;
  price: number;
  qty: number;
  sku: string;
}

const TIER_COLOR: Record<string, string> = {
  Platinum: "#7c3aed",
  Gold: "#d97706",
  Silver: "#64748b",
};

// ── Change Patient Modal ───────────────────────────────────
function ChangePatientModal({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (p: PosCustomer) => void;
}) {
  const [search, setSearch] = useState("");

  const { data: results = [], isPending } = useQuery({
    queryKey: ["pos-customers", search],
    queryFn: () => searchPosCustomers({ data: { query: search } }),
    enabled: open,
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Change Customer</DialogTitle>
          <p className="text-xs text-muted-foreground">Select a patient for this transaction</p>
        </DialogHeader>
        <div className="relative mb-3">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input placeholder="Search customer..." className="pl-8 h-8 text-xs"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="space-y-1">
          {isPending ? (
            <p className="py-6 text-center text-xs text-muted-foreground">Searching…</p>
          ) : results.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">No customers found.</p>
          ) : (
            results.map(p => (
              <button
                key={p.id}
                onClick={() => { onSelect(p); onClose(); }}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-muted transition-colors text-left"
              >
                <Avatar className="w-9 h-9 flex-shrink-0">
                  <AvatarFallback style={{ background: "#1a4a6e", color: "white" }} className="text-xs">
                    {p.initials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{p.name}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {p.code ?? "—"}{p.phone ? ` · ${p.phone}` : ""}
                  </p>
                </div>
                {p.tier && (
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                    style={{ background: "rgba(45,138,158,0.1)", color: TIER_COLOR[p.tier] ?? "#64748b" }}
                  >
                    {p.tier}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
        <DialogFooter className="mt-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Cash Drawer / End-of-Day Modal ─────────────────────────
function CashDrawerModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: active, isPending } = useQuery({
    queryKey: ["cash-session"],
    queryFn: () => getActiveCashSession(),
    enabled: open,
  });
  const { data: history = [] } = useQuery({
    queryKey: ["cash-sessions"],
    queryFn: () => listCashSessions(),
    enabled: open,
  });

  const [openingAmount, setOpeningAmount] = useState("");
  const [closingAmount, setClosingAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["cash-session"] }),
      queryClient.invalidateQueries({ queryKey: ["cash-sessions"] }),
    ]);

  const handleOpenDrawer = async () => {
    setBusy(true);
    setError(null);
    try {
      await openCashSession({ data: { openingAmount: Number(openingAmount) || 0 } });
      setOpeningAmount("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the drawer.");
    } finally {
      setBusy(false);
    }
  };

  const handleCloseDrawer = async () => {
    if (!active) return;
    setBusy(true);
    setError(null);
    try {
      await closeCashSession({ data: { sessionId: active.id, closingAmount: Number(closingAmount) || 0 } });
      setClosingAmount("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reconcile the drawer.");
    } finally {
      setBusy(false);
    }
  };

  const counted = Number(closingAmount);
  const previewVariance = active && closingAmount !== "" ? counted - active.expectedAmount : null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Cash Drawer</DialogTitle>
          <p className="text-xs text-muted-foreground">Open the till and reconcile cash at end of day</p>
        </DialogHeader>

        {isPending ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
        ) : active ? (
          <div className="space-y-3 py-1">
            <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground text-xs">Opening float</span><span className="font-medium">RWF {active.openingAmount.toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground text-xs">Cash collected ({active.paymentCount})</span><span className="font-medium">RWF {active.cashCollected.toLocaleString()}</span></div>
              <div className="flex justify-between pt-1.5 border-t border-border font-bold" style={{ color: "#0c2340" }}>
                <span className="text-sm">Expected in drawer</span><span>RWF {active.expectedAmount.toLocaleString()}</span>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Counted Cash (RWF)</Label>
              <Input type="number" placeholder="0" className="h-9 text-sm" value={closingAmount}
                onChange={(e) => setClosingAmount(e.target.value)} />
            </div>
            {previewVariance !== null && (
              <div
                className="flex items-center justify-between p-2.5 rounded-xl text-sm"
                style={{
                  background: previewVariance === 0 ? "rgba(34,197,94,0.08)" : "rgba(245,158,11,0.08)",
                  border: `1px solid ${previewVariance === 0 ? "rgba(34,197,94,0.3)" : "rgba(245,158,11,0.3)"}`,
                }}
              >
                <span className="text-xs font-semibold" style={{ color: previewVariance === 0 ? "#16a34a" : "#d97706" }}>
                  {previewVariance === 0 ? "Balanced" : previewVariance > 0 ? "Over" : "Short"}
                </span>
                <span className="font-bold" style={{ color: previewVariance === 0 ? "#16a34a" : "#d97706" }}>
                  RWF {Math.abs(previewVariance).toLocaleString()}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 py-1">
            <p className="text-sm text-muted-foreground">No cash session is open. Enter the opening float to start the day.</p>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Opening Float (RWF)</Label>
              <Input type="number" placeholder="0" className="h-9 text-sm" value={openingAmount}
                onChange={(e) => setOpeningAmount(e.target.value)} />
            </div>
          </div>
        )}

        {history.length > 0 && (
          <div className="pt-2 border-t border-border">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Recent reconciliations</p>
            <div className="space-y-1.5 max-h-32 overflow-y-auto">
              {history.map((session) => (
                <div key={session.id} className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{new Date(session.closedAt).toLocaleDateString("en-US", { day: "numeric", month: "short" })}</span>
                  <span className="text-muted-foreground">RWF {session.closingAmount.toLocaleString()}</span>
                  <span
                    className="font-semibold"
                    style={{ color: session.varianceAmount === 0 ? "#16a34a" : "#d97706" }}
                  >
                    {session.varianceAmount === 0 ? "Balanced" : `${session.varianceAmount > 0 ? "+" : ""}${session.varianceAmount.toLocaleString()}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && <p className="text-xs text-red-600">{error}</p>}

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
          {active ? (
            <Button size="sm" onClick={handleCloseDrawer} disabled={busy || closingAmount === ""}
              style={{ background: "#1a4a6e", color: "white" }}>
              {busy ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Reconciling…</> : "Close & Reconcile"}
            </Button>
          ) : (
            <Button size="sm" onClick={handleOpenDrawer} disabled={busy || openingAmount === ""}
              style={{ background: "#2d8a9e", color: "white" }}>
              {busy ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Opening…</> : "Open Drawer"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function POS() {
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [changePatientOpen, setChangePatientOpen] = useState(false);
  const [cashDrawerOpen, setCashDrawerOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("card");
  const [cashAmount, setCashAmount] = useState("");
  const [insuranceAmount, setInsuranceAmount] = useState("120000");
  const [processing, setProcessing] = useState(false);
  const [quoteSaving, setQuoteSaving] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [paymentResult, setPaymentResult] = useState<{
    orderId: string;
    orderNumber: string;
    capturedAmount: number;
    balanceAmount: number;
  } | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [activeQuote, setActiveQuote] = useState<{
    orderId: string;
    orderNumber: string;
  } | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<PosCustomer | null>(null);
  const queryClient = useQueryClient();

  const { data: catalogData = [], isPending } = useQuery({
    queryKey: ["pos-products"],
    queryFn: () => listPosProducts(),
  });
  const catalog = catalogData.map(toCatalogProduct);

  const filteredCatalog = catalog.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase())
  );

  const addToCart = (product: CatalogProduct) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) => i.id === product.id ? { ...i, qty: i.qty + 1 } : i);
      }
      return [...prev, { id: product.id, name: product.name, price: product.price, qty: 1, sku: product.sku }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => i.id === id ? { ...i, qty: i.qty + delta } : i)
        .filter((i) => i.qty > 0)
    );
  };

  const removeFromCart = (id: string) => setCart((prev) => prev.filter((i) => i.id !== id));

  const cartSignature = useMemo(
    () => cart.map((item) => `${item.id}:${item.qty}`).join("|"),
    [cart],
  );

  useEffect(() => {
    setActiveQuote(null);
    setQuoteError(null);
  }, [cartSignature, selectedCustomer?.id]);

  const { subtotal, discount, tax: vat, total } = calculateOrderAmounts(
    cart.reduce((sum, i) => sum + i.price * i.qty, 0),
  );

  const insuranceCovered = parseFloat(insuranceAmount) || 0;
  const cashPaid = parseFloat(cashAmount) || 0;
  const capturedAmount = resolveCapturedAmount({
    paymentMethod,
    total,
    cashReceived: cashPaid,
    insuranceCovered,
  });
  const remaining = resolveOutstandingBalance(total, capturedAmount);

  const handleCreateQuote = async () => {
    if (!selectedCustomer) {
      setQuoteError("Select a customer before saving a proforma.");
      return;
    }

    setQuoteSaving(true);
    setQuoteError(null);

    try {
      const result = await createQuote({
        data: {
          customerId: selectedCustomer.id,
          items: cart.map((item) => ({ productId: item.id, qty: item.qty })),
        },
      });

      setActiveQuote({
        orderId: result.id,
        orderNumber: result.orderNumber,
      });
    } catch (err) {
      setQuoteError(err instanceof Error ? err.message : "Could not save proforma.");
    } finally {
      setQuoteSaving(false);
    }
  };

  const handleProcessPayment = async () => {
    if (!selectedCustomer) {
      setPayError("Select a customer before checking out.");
      return;
    }
    setProcessing(true);
    setPayError(null);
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
              items: cart.map((i) => ({ productId: i.id, qty: i.qty })),
            },
          });
      setPaymentResult({
        orderId: result.orderId,
        orderNumber: result.orderNumber,
        capturedAmount: result.capturedAmount,
        balanceAmount: result.balanceAmount,
      });
      setCompleted(true);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["pos-products"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-data"] }),
      ]);
      setTimeout(() => {
        setCompleted(false);
        setPaymentOpen(false);
        setCart([]);
        setPaymentResult(null);
        setActiveQuote(null);
      }, 2500);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Payment could not be processed.");
    } finally {
      setProcessing(false);
    }
  };

  const payMethods: { id: PaymentMethod; label: string; icon: typeof CreditCard }[] = [
    { id: "card", label: "Visa/MC", icon: CreditCard },
    { id: "momo", label: "MoMo Pay", icon: Banknote },
    { id: "cash", label: "Cash", icon: Banknote },
    { id: "insurance", label: "Insurance", icon: Shield },
  ];

  return (
    <AppLayout title="Point of Sale" subtitle="Browse products and check out">
      <div className="flex flex-col lg:flex-row gap-4 h-full min-h-0">
        {/* Left: Product catalog */}
        <div className="flex-1 min-w-0 flex flex-col gap-4">
          {/* Customer + actions bar */}
          <Card className="shadow-sm">
            <CardContent className="p-3 flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <Avatar className="w-8 h-8 flex-shrink-0">
                  <AvatarFallback style={{ background: "rgba(45,138,158,0.15)" }} className="text-xs">
                    {selectedCustomer ? (
                      <span style={{ color: "#2d8a9e" }} className="text-xs font-semibold">{selectedCustomer.initials}</span>
                    ) : (
                      <User className="w-4 h-4" style={{ color: "#2d8a9e" }} />
                    )}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-semibold text-foreground">{selectedCustomer?.name ?? "Walk-in customer"}</p>
                  <p className="text-xs text-muted-foreground">
                    {selectedCustomer ? "5% loyalty discount" : "No customer attached"}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="h-8 text-xs"
                  onClick={() => setChangePatientOpen(true)}>
                  <User className="w-3 h-3 mr-1" /> Change Customer
                </Button>
                <Button variant="outline" size="sm" className="h-8 text-xs"
                  onClick={() => setCashDrawerOpen(true)}>
                  <Banknote className="w-3 h-3 mr-1" /> Cash Drawer
                </Button>
                <Button variant="outline" size="sm" className="h-8 text-xs">
                  <ScanLine className="w-3 h-3 mr-1" /> Scan
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search products by name or SKU..."
              className="pl-10 h-10"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Product Grid */}
          {isPending ? (
            <div className="py-16 text-center text-sm text-muted-foreground">Loading products…</div>
          ) : filteredCatalog.length === 0 ? (
            <div className="py-16 flex flex-col items-center text-center">
              <Package className="w-10 h-10 text-muted-foreground/40 mb-2" />
              <p className="text-sm font-medium text-foreground">{catalog.length === 0 ? "No products available" : "No matches"}</p>
              <p className="text-xs text-muted-foreground">{catalog.length === 0 ? "Add products in Inventory to sell them here." : "Try a different search."}</p>
            </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 overflow-y-auto">
            {filteredCatalog.map((product) => {
              const inCart = cart.find((i) => i.id === product.id);
              return (
                <Card
                  key={product.id}
                  onClick={() => { if (product.stock > 0) addToCart(product); }}
                  className={cn(
                    "shadow-sm hover:shadow-sm transition-all",
                    product.stock <= 0 ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
                  )}
                  style={inCart ? { boxShadow: "inset 0 0 0 2px #2d8a9e" } : {}}
                >
                  <CardContent className="p-3">
                    <div className="flex items-start gap-3">
                      <div className="w-14 h-14 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0 bg-muted">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt="" className="w-full h-full object-cover" />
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
                              className="text-[10px] flex-shrink-0 px-1.5"
                              style={{ background: "#2d8a9e", color: "white", border: "none" }}
                            >
                              ✓ {inCart.qty}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground font-mono mt-0.5">{product.sku}</p>
                        <div className="flex items-center justify-between mt-2">
                          <div>
                            <span
                              className="text-sm font-bold"
                              style={{ color: "#0c2340", fontFamily: "Sora, sans-serif" }}
                            >
                              RWF {product.price.toLocaleString()}
                            </span>
                            <span className="text-xs text-muted-foreground ml-1">
                              ({product.stock} in stock)
                            </span>
                          </div>
                          <Button
                            size="sm"
                            className="h-7 w-7 p-0 rounded-lg"
                            onClick={(e) => { e.stopPropagation(); addToCart(product); }}
                            disabled={product.stock === 0}
                            style={{ background: "#2d8a9e", color: "white" }}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          )}
        </div>

        {/* Right: Order Summary (Sticky cart) */}
        <div className="w-full lg:w-80 xl:w-96 flex-shrink-0 flex flex-col">
          <Card className="shadow-sm flex flex-col h-full min-h-0 max-h-[calc(100vh-120px)] sticky top-0">
            <CardHeader className="pb-2 flex-shrink-0">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold flex items-center gap-2" style={{ fontFamily: "Sora, sans-serif" }}>
                  <ShoppingCart className="w-4 h-4" style={{ color: "#2d8a9e" }} />
                  Order Summary
                </CardTitle>
                <Badge variant="secondary" className="text-xs">
                  {cart.length} items
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">New sale</p>
              {activeQuote && (
                <p className="mt-1 text-xs font-semibold" style={{ color: "#2d8a9e" }}>
                  Proforma {activeQuote.orderNumber} ready to convert
                </p>
              )}
            </CardHeader>

            {/* Cart items */}
            <div className="flex-1 overflow-y-auto px-4 space-y-2 min-h-0">
              {cart.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground text-xs">
                  <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  No items added yet
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.id} className="flex items-center gap-2 py-2 border-b border-border last:border-0">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 bg-muted">
                      <Package className="w-4 h-4 text-muted-foreground/50" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">{item.name}</p>
                      <p className="text-xs text-muted-foreground">RWF {item.price.toLocaleString()} each</p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => updateQty(item.id, -1)}
                        className="w-6 h-6 rounded border border-border flex items-center justify-center hover:bg-muted transition-colors"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold">{item.qty}</span>
                      <button
                        onClick={() => updateQty(item.id, 1)}
                        className="w-6 h-6 rounded border border-border flex items-center justify-center hover:bg-muted transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="text-sm font-semibold text-foreground w-20 text-right flex-shrink-0">
                      RWF {(item.price * item.qty).toLocaleString()}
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
            </div>

            {/* Totals */}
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
                  <span className="font-medium text-xs">RWF {subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs" style={{ color: "#22c55e" }}>Discount (5%)</span>
                  <span className="text-xs font-medium" style={{ color: "#22c55e" }}>-RWF {discount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-xs">VAT (18%)</span>
                  <span className="font-medium text-xs">RWF {vat.toLocaleString()}</span>
                </div>
                <Separator />
                <div className="flex justify-between pt-1">
                  <span className="font-bold text-sm" style={{ color: "#0c2340" }}>Grand Total</span>
                  <span
                    className="font-bold text-base"
                    style={{ color: "#0c2340", fontFamily: "Sora, sans-serif" }}
                  >
                    RWF {total.toLocaleString()}
                  </span>
                </div>
              </div>

              {quoteError && (
                <p className="text-xs text-red-600">{quoteError}</p>
              )}

              <div className="flex gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 h-9 text-xs"
                  onClick={handleCreateQuote}
                  disabled={cart.length === 0 || !selectedCustomer || quoteSaving || !!activeQuote}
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
                  onClick={() => { setPayError(null); setPaymentOpen(true); }}
                  disabled={cart.length === 0 || !selectedCustomer}
                  style={{ background: "#1a4a6e", color: "white" }}
                  title={!selectedCustomer ? "Select a customer first" : undefined}
                >
                  <CreditCard className="w-3 h-3 mr-1" /> Checkout
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Payment Modal */}
      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>
              {completed ? "Payment Successful!" : "Process Payment"}
            </DialogTitle>
          </DialogHeader>

          {completed ? (
            <div className="py-8 flex flex-col items-center gap-4">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center"
                style={{ background: "rgba(34,197,94,0.1)" }}
              >
                <CheckCircle2 className="w-8 h-8" style={{ color: "#22c55e" }} />
              </div>
              <div className="text-center">
                <p className="font-semibold text-foreground mb-1">
                  {paymentResult?.balanceAmount
                    ? `Deposit of RWF ${paymentResult.capturedAmount.toLocaleString()} received`
                    : `Payment of RWF ${paymentResult?.capturedAmount.toLocaleString() ?? total.toLocaleString()} received`}
                </p>
                {paymentResult?.orderNumber && (
                  <p className="text-xs font-semibold mb-0.5" style={{ color: "#2d8a9e" }}>
                    Order {paymentResult.orderNumber}
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  {paymentResult?.balanceAmount
                    ? `Balance outstanding: RWF ${paymentResult.balanceAmount.toLocaleString()}`
                    : `Receipt sent to ${selectedCustomer?.name ?? "walk-in customer"}`}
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
              {/* Order summary */}
              <div className="p-3 rounded-xl" style={{ background: "rgba(45,138,158,0.06)", border: "1px solid rgba(45,138,158,0.15)" }}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-muted-foreground">Customer</span>
                  <span className="font-semibold">{selectedCustomer?.name ?? "Walk-in customer"}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Grand Total</span>
                  <span className="font-bold text-lg" style={{ color: "#0c2340", fontFamily: "Sora, sans-serif" }}>
                    RWF {total.toLocaleString()}
                  </span>
                </div>
                {activeQuote && (
                  <div className="mt-1 flex justify-between text-sm">
                    <span className="text-muted-foreground">Quote</span>
                    <span className="font-semibold" style={{ color: "#2d8a9e" }}>
                      {activeQuote.orderNumber}
                    </span>
                  </div>
                )}
              </div>

              {/* Payment method toggle */}
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  Payment Method
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {payMethods.map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setPaymentMethod(m.id)}
                        className={cn(
                          "flex flex-col items-center gap-1.5 p-2.5 rounded-xl border-2 transition-all text-xs font-semibold",
                          active ? "text-white" : "text-muted-foreground hover:text-foreground border-border hover:border-[#2d8a9e]"
                        )}
                        style={active ? { background: "#2d8a9e", borderColor: "#2d8a9e" } : {}}
                      >
                        <Icon className="w-4 h-4" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic input */}
              {paymentMethod === "cash" && (
                <div>
                  <p className="text-xs font-semibold mb-1.5">Cash Received</p>
                  <Input
                    type="number"
                    placeholder="0"
                    value={cashAmount}
                    onChange={(e) => setCashAmount(e.target.value)}
                    className="h-10 text-sm font-semibold"
                  />
                  {cashPaid > 0 && cashPaid >= total && (
                    <p className="text-xs mt-1.5" style={{ color: "#22c55e" }}>
                      Change Due: RWF {Math.round(cashPaid - total).toLocaleString()}
                    </p>
                  )}
                </div>
              )}

              {paymentMethod === "momo" && (
                <div className="p-3 rounded-xl" style={{ background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.2)" }}>
                  <p className="text-xs font-semibold mb-1" style={{ color: "#d97706" }}>Mobile Money (MTN/Airtel)</p>
                  <p className="text-xs text-muted-foreground">Send RWF {total.toLocaleString()} to: <span className="font-bold">*182*8*1#</span></p>
                </div>
              )}

              {paymentMethod === "insurance" && (
                <div>
                  <p className="text-xs font-semibold mb-1.5">Insurance Amount (RWF)</p>
                  <Input
                    type="number"
                    value={insuranceAmount}
                    onChange={(e) => setInsuranceAmount(e.target.value)}
                    className="h-10 text-sm font-semibold"
                  />
                </div>
              )}

              {/* Balance remaining */}
              {(paymentMethod === "insurance" || paymentMethod === "cash") && (
                <div
                  className="flex items-center justify-between p-3 rounded-xl"
                  style={{
                    background: remaining > 0 ? "rgba(245,158,11,0.08)" : "rgba(34,197,94,0.08)",
                    border: `1px solid ${remaining > 0 ? "rgba(245,158,11,0.3)" : "rgba(34,197,94,0.3)"}`,
                  }}
                >
                  <span className="text-xs font-semibold" style={{ color: remaining > 0 ? "#d97706" : "#16a34a" }}>
                    {remaining > 0 ? "Balance Remaining" : "Fully Paid"}
                  </span>
                  <span
                    className="text-lg font-bold"
                    style={{
                      color: remaining > 0 ? "#d97706" : "#16a34a",
                      fontFamily: "Sora, sans-serif",
                    }}
                  >
                    RWF {remaining.toLocaleString()}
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
                style={{ background: "#1a4a6e", color: "white" }}
              >
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Confirm Payment RWF {capturedAmount.toLocaleString()}
                  </>
                )}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Change Patient Modal */}
      <ChangePatientModal
        open={changePatientOpen}
        onClose={() => setChangePatientOpen(false)}
        onSelect={setSelectedCustomer}
      />
      <CashDrawerModal open={cashDrawerOpen} onClose={() => setCashDrawerOpen(false)} />
    </AppLayout>
  );
}

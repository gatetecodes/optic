import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import {
  Search,
  Plus,
  Filter,
  Download,
  Upload,
  Package,
  AlertTriangle,
  TrendingDown,
  RefreshCw,
  ChevronDown,
  MoreHorizontal,
  Edit,
  Trash2,
  ArrowUpDown,
  Loader2,
  Save,
  ImagePlus,
  ArrowDownToLine,
  ShoppingCart,
  Undo2,
  ArrowLeftRight,
  ClipboardList,
  Truck,
  PackagePlus,
  CheckCircle2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listInventory } from "#/platform/inventory/server/list-inventory";
import type { InventoryRow } from "#/platform/inventory/server/list-inventory";
import {
  createPurchaseOrder,
  listProcurementSnapshot,
  receivePurchaseOrder,
} from "#/platform/inventory/server/procurement";
import {
  createTransfer,
  receiveTransfer,
  listTransfers,
  listTenantBranches,
  recordStockCount,
} from "#/platform/inventory/server/inventory-ops";
import type { TransferRow } from "#/platform/inventory/server/inventory-ops";
import {
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
} from "#/platform/catalog/server/product-mutations";

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

type InventoryItem = {
  id: string; name: string; sku: string; category: string; brand: string;
  qty: number; reorder: number; price: string; cost: string; status: string;
  imageUrl: string | null;
};

type ReorderItem = {
  productId: string;
  sku: string;
  productName: string;
  brand: string;
  category: string;
  onHandQuantity: number;
  reorderPoint: number;
  suggestedQuantity: number;
  status: "low_stock" | "out_of_stock";
  latestPurchaseOrder: {
    id: string;
    reference: string;
    status: string;
    quantityOrdered: number;
    quantityReceived: number;
  } | null;
};

type PurchaseOrderRow = Awaited<ReturnType<typeof listProcurementSnapshot>>["purchaseOrders"][number];

function formatShortDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
  });
}

function humanize(value: string | null | undefined) {
  if (!value) return "—";
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

type MovementMeta = { label: string; icon: typeof Package; color: string; bg: string };

const MOVEMENT_META: Record<string, MovementMeta> = {
  RECEIPT: { label: "Receipt", icon: ArrowDownToLine, color: "#16a34a", bg: "rgba(34,197,94,0.1)" },
  SALE: { label: "Sale", icon: ShoppingCart, color: "#dc2626", bg: "rgba(239,68,68,0.1)" },
  RETURN: { label: "Return", icon: Undo2, color: "#16a34a", bg: "rgba(34,197,94,0.1)" },
  ADJUSTMENT: { label: "Adjustment", icon: RefreshCw, color: "#2d8a9e", bg: "rgba(45,138,158,0.1)" },
  TRANSFER_IN: { label: "Transfer In", icon: ArrowLeftRight, color: "#16a34a", bg: "rgba(34,197,94,0.1)" },
  TRANSFER_OUT: { label: "Transfer Out", icon: ArrowLeftRight, color: "#dc2626", bg: "rgba(239,68,68,0.1)" },
  COUNT: { label: "Count", icon: ClipboardList, color: "#64748b", bg: "rgba(100,116,139,0.1)" },
  REMAKE: { label: "Remake", icon: RefreshCw, color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
};

function movementMeta(type: string): MovementMeta {
  return MOVEMENT_META[type] ?? { label: humanize(type), icon: RefreshCw, color: "#64748b", bg: "rgba(100,116,139,0.1)" };
}

const PO_STATUS_STYLE: Record<string, { label: string; color: string; bg: string }> = {
  DRAFT: { label: "Draft", color: "#64748b", bg: "rgba(100,116,139,0.12)" },
  SUBMITTED: { label: "Submitted", color: "#2d8a9e", bg: "rgba(45,138,158,0.12)" },
  PARTIALLY_RECEIVED: { label: "Partial", color: "#d97706", bg: "rgba(245,158,11,0.12)" },
  RECEIVED: { label: "Received", color: "#16a34a", bg: "rgba(34,197,94,0.12)" },
  CANCELLED: { label: "Cancelled", color: "#dc2626", bg: "rgba(239,68,68,0.12)" },
};

function poStatusStyle(status: string) {
  return PO_STATUS_STYLE[status] ?? { label: humanize(status), color: "#64748b", bg: "rgba(100,116,139,0.12)" };
}

const STATUS_MAP: Record<InventoryRow["status"], string> = {
  in_stock: "in_stock",
  low_stock: "low",
  out_of_stock: "out",
};

function toItem(row: InventoryRow): InventoryItem {
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    category: row.category,
    brand: row.brand,
    qty: row.quantity,
    reorder: row.reorderPoint ?? 0,
    price: row.price === null ? "—" : `RWF ${row.price.toLocaleString()}`,
    cost: "—",
    status: STATUS_MAP[row.status],
    imageUrl: row.imageUrl,
  };
}

const categories = ["All", "Frames", "Lenses", "Contact Lenses", "Accessories"];

const StockDot = ({ status }: { status: string }) => {
  const cfg = {
    in_stock: { color: "#22c55e", label: "In Stock", bg: "rgba(34,197,94,0.1)" },
    low: { color: "#f59e0b", label: "Low Stock", bg: "rgba(245,158,11,0.1)" },
    out: { color: "#ef4444", label: "Out of Stock", bg: "rgba(239,68,68,0.1)" },
  }[status] || { color: "#94a3b8", label: "Unknown", bg: "rgba(148,163,184,0.1)" };

  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded-full"
      style={{ background: cfg.bg, color: cfg.color }}
    >
      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: cfg.color }} />
      {cfg.label}
    </span>
  );
};

// ── Add Product Modal ──────────────────────────────────────
function AddProductModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "", sku: "", category: "Frames", brand: "", price: "", cost: "", qty: "", reorder: "",
  });

  const onPickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setImagePreview(await readFileAsDataUrl(file));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await createProduct({ data: { ...form, imageDataUrl: imagePreview } });
      await queryClient.invalidateQueries({ queryKey: ["inventory"] });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add product.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Add New Product</DialogTitle>
          <p className="text-xs text-muted-foreground">Add a new product to the inventory catalog</p>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Product Image</Label>
            <label className="flex items-center gap-3 p-3 rounded-xl border border-dashed border-border cursor-pointer hover:bg-muted/40 transition-colors">
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="w-14 h-14 rounded-lg object-cover flex-shrink-0" />
              ) : (
                <div className="w-14 h-14 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                  <ImagePlus className="w-5 h-5 text-muted-foreground" />
                </div>
              )}
              <div className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Click to upload</span>
                <br />PNG or JPG, up to 5MB
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={onPickImage} />
            </label>
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Product Name</Label>
            <Input placeholder="e.g. Ray-Ban RB3025 Aviator" className="h-9 text-sm" value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">SKU Code</Label>
            <Input placeholder="RB3025-G" className="h-9 text-sm font-mono" value={form.sku}
              onChange={e => setForm({ ...form, sku: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Brand</Label>
            <Input placeholder="Ray-Ban, Zeiss..." className="h-9 text-sm" value={form.brand}
              onChange={e => setForm({ ...form, brand: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Category</Label>
            <Select value={form.category} onValueChange={v => setForm({ ...form, category: v })}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["Frames", "Lenses", "Contact Lenses", "Accessories"].map(c => (
                  <SelectItem key={c} value={c} className="text-sm">{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Current Quantity</Label>
            <Input type="number" placeholder="0" className="h-9 text-sm" value={form.qty}
              onChange={e => setForm({ ...form, qty: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Selling Price (RWF)</Label>
            <Input placeholder="149,500" className="h-9 text-sm" value={form.price}
              onChange={e => setForm({ ...form, price: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Cost Price (RWF)</Label>
            <Input placeholder="65,000" className="h-9 text-sm" value={form.cost}
              onChange={e => setForm({ ...form, cost: e.target.value })} />
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Reorder Point</Label>
            <Input type="number" placeholder="5" className="h-9 text-sm" value={form.reorder}
              onChange={e => setForm({ ...form, reorder: e.target.value })} />
          </div>
        </div>
        {error && <p className="text-xs text-red-600 px-1">{error}</p>}
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving || !form.name || !form.sku}
            style={{ background: "#2d8a9e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</>
              : <><Plus className="w-3 h-3 mr-1" /> Add Product</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Edit Product Modal ─────────────────────────────────────
function EditProductModal({ open, onClose, item }: { open: boolean; onClose: () => void; item: InventoryItem | null }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: item?.name || "", sku: item?.sku || "", brand: item?.brand || "",
    category: item?.category || "Frames", price: item?.price || "", cost: item?.cost || "",
    qty: String(item?.qty || ""), reorder: String(item?.reorder || ""),
  });

  const onPickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setImagePreview(await readFileAsDataUrl(file));
  };

  const handleSave = async () => {
    if (!item) return;
    setSaving(true);
    setError(null);
    try {
      await updateProduct({
        data: {
          id: item.id,
          name: form.name,
          sku: form.sku,
          brand: form.brand,
          price: form.price,
          cost: form.cost,
          qty: form.qty,
          reorder: form.reorder,
          imageDataUrl: imagePreview,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["inventory"] });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Edit Product</DialogTitle>
          <p className="text-xs text-muted-foreground">Update product details for <span className="font-semibold" style={{ color: "#2d8a9e" }}>{item.sku}</span></p>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Product Image</Label>
            <label className="flex items-center gap-3 p-3 rounded-xl border border-dashed border-border cursor-pointer hover:bg-muted/40 transition-colors">
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="w-14 h-14 rounded-lg object-cover flex-shrink-0" />
              ) : (
                <div className="w-14 h-14 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                  <ImagePlus className="w-5 h-5 text-muted-foreground" />
                </div>
              )}
              <div className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Click to upload</span>
                <br />Replace product image
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={onPickImage} />
            </label>
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Product Name</Label>
            <Input className="h-9 text-sm" value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">SKU Code</Label>
            <Input className="h-9 text-sm font-mono" value={form.sku}
              onChange={e => setForm({ ...form, sku: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Brand</Label>
            <Input className="h-9 text-sm" value={form.brand}
              onChange={e => setForm({ ...form, brand: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Selling Price (RWF)</Label>
            <Input className="h-9 text-sm" value={form.price}
              onChange={e => setForm({ ...form, price: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Cost Price (RWF)</Label>
            <Input className="h-9 text-sm" value={form.cost}
              onChange={e => setForm({ ...form, cost: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Current Quantity</Label>
            <Input type="number" className="h-9 text-sm" value={form.qty}
              onChange={e => setForm({ ...form, qty: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Reorder Point</Label>
            <Input type="number" className="h-9 text-sm" value={form.reorder}
              onChange={e => setForm({ ...form, reorder: e.target.value })} />
          </div>
        </div>
        {error && <p className="text-xs text-red-600 px-1">{error}</p>}
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving}
            style={{ background: "#1a4a6e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</>
              : <><Save className="w-3 h-3 mr-1" /> Save Changes</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Adjust Stock Modal ─────────────────────────────────────
function AdjustStockModal({ open, onClose, item }: { open: boolean; onClose: () => void; item: InventoryItem | null }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [adjustQty, setAdjustQty] = useState("");
  const [reason, setReason] = useState("received");

  const handleSave = async () => {
    if (!item) return;
    setSaving(true);
    try {
      await adjustStock({ data: { id: item.id, delta: parseInt(adjustQty || "0", 10), reason } });
      await queryClient.invalidateQueries({ queryKey: ["inventory"] });
      setAdjustQty("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Adjust Stock Quantity</DialogTitle>
          <p className="text-xs text-muted-foreground">{item.name}</p>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "rgba(45,138,158,0.07)" }}>
            <div>
              <p className="text-xs text-muted-foreground">Current Quantity</p>
              <p className="text-2xl font-bold" style={{ fontFamily: "Sora, sans-serif", color: "#0c2340" }}>{item.qty}</p>
            </div>
            <div className="text-muted-foreground px-2">→</div>
            <div>
              <p className="text-xs text-muted-foreground">New Quantity</p>
              <p className="text-2xl font-bold" style={{ fontFamily: "Sora, sans-serif", color: "#2d8a9e" }}>
                {adjustQty ? Math.max(0, item.qty + parseInt(adjustQty || "0")) : "—"}
              </p>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Adjustment Amount (+ or -)</Label>
            <Input type="number" placeholder="+10 or -3" className="h-9 text-sm" value={adjustQty}
              onChange={e => setAdjustQty(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Reason</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="received" className="text-sm">New Stock Received</SelectItem>
                <SelectItem value="damaged" className="text-sm">Damaged Goods</SelectItem>
                <SelectItem value="sold" className="text-sm">Sold</SelectItem>
                <SelectItem value="correction" className="text-sm">Stock Correction</SelectItem>
                <SelectItem value="return" className="text-sm">Returned Goods</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving || !adjustQty}
            style={{ background: "#2d8a9e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</>
              : <><RefreshCw className="w-3 h-3 mr-1" /> Adjust Quantity</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Delete Confirm Modal ───────────────────────────────────
function DeleteProductModal({ open, onClose, item }: { open: boolean; onClose: () => void; item: InventoryItem | null }) {
  const queryClient = useQueryClient();
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!item) return;
    setDeleting(true);
    try {
      await deleteProduct({ data: { id: item.id } });
      await queryClient.invalidateQueries({ queryKey: ["inventory"] });
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif", color: "#dc2626" }}>Delete Product</DialogTitle>
        </DialogHeader>
        <div className="py-2">
          <p className="text-sm text-foreground mb-1">
            Are you sure you want to delete <span className="font-semibold">{item.name}</span>?
          </p>
          <p className="text-xs text-muted-foreground">It will be removed from the active catalog. Historical orders are preserved.</p>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleDelete} disabled={deleting}
            style={{ background: "#dc2626", color: "white" }}>
            {deleting ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Deleting...</>
              : <><Trash2 className="w-3 h-3 mr-1" /> Yes, Delete</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreatePurchaseOrderModal({
  open,
  onClose,
  item,
}: {
  open: boolean;
  onClose: () => void;
  item: ReorderItem | null;
}) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [supplierName, setSupplierName] = useState("Vision Source Supply");
  const [quantityOrdered, setQuantityOrdered] = useState("");
  const [unitCost, setUnitCost] = useState("");

  useEffect(() => {
    if (item) {
      setQuantityOrdered(String(item.suggestedQuantity));
      setUnitCost("");
      setError(null);
    }
  }, [item]);

  if (!item) return null;

  const handleSave = async () => {
    setSaving(true);
    setError(null);

    try {
      await createPurchaseOrder({
        data: {
          productId: item.productId,
          supplierName,
          quantityOrdered: Number(quantityOrdered),
          unitCost: Number(unitCost),
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory-procurement"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
      ]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create purchase order.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Create Purchase Order</DialogTitle>
          <p className="text-xs text-muted-foreground">Raise a supplier order for {item.productName}</p>
        </DialogHeader>
        <div className="space-y-3 py-1">
          <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">On hand</span>
              <span className="font-semibold text-foreground">{item.onHandQuantity}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-muted-foreground">Reorder point</span>
              <span className="font-semibold text-foreground">{item.reorderPoint}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-muted-foreground">Suggested</span>
              <span className="font-semibold" style={{ color: "#2d8a9e" }}>{item.suggestedQuantity}</span>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Supplier</Label>
            <Input
              className="h-9 text-sm"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Quantity</Label>
              <Input
                type="number"
                className="h-9 text-sm"
                value={quantityOrdered}
                onChange={(e) => setQuantityOrdered(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Unit Cost (RWF)</Label>
              <Input
                type="number"
                className="h-9 text-sm"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
              />
            </div>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving || !supplierName.trim() || Number(quantityOrdered) <= 0 || Number(unitCost) <= 0}
            style={{ background: "#2d8a9e", color: "white" }}
          >
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</> : "Create PO"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReceivePurchaseOrderButton({ purchaseOrder }: { purchaseOrder: PurchaseOrderRow }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);

  const handleReceive = async () => {
    setSaving(true);
    try {
      await receivePurchaseOrder({
        data: {
          purchaseOrderId: purchaseOrder.id,
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory-procurement"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-data"] }),
      ]);
    } finally {
      setSaving(false);
    }
  };

  if (purchaseOrder.status === "RECEIVED") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" /> Received
      </span>
    );
  }

  if (purchaseOrder.status === "CANCELLED") {
    return <span className="text-xs text-muted-foreground">Cancelled</span>;
  }

  return (
    <Button
      size="sm"
      className="h-7 text-xs"
      disabled={saving}
      onClick={handleReceive}
      style={{ background: "#1a4a6e", color: "white" }}
    >
      {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Receiving...</> : <><ArrowDownToLine className="w-3 h-3 mr-1" /> Receive</>}
    </Button>
  );
}

// ── Record Stock Count Modal ───────────────────────────────
function RecordCountModal({ open, onClose, item }: { open: boolean; onClose: () => void; item: InventoryItem | null }) {
  const queryClient = useQueryClient();
  const [counted, setCounted] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!item) return null;

  const variance = counted === "" ? null : Number(counted) - item.qty;

  const handleSave = async () => {
    setBusy(true);
    setError(null);
    try {
      await recordStockCount({ data: { productId: item.id, countedQuantity: Number(counted) || 0 } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory-procurement"] }),
      ]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record the count.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Record Stock Count</DialogTitle>
          <p className="text-xs text-muted-foreground">{item.name} · {item.sku}</p>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "rgba(45,138,158,0.07)" }}>
            <div>
              <p className="text-xs text-muted-foreground">System quantity</p>
              <p className="text-2xl font-bold" style={{ fontFamily: "Sora, sans-serif", color: "#0c2340" }}>{item.qty}</p>
            </div>
            <div className="text-muted-foreground px-2">→</div>
            <div>
              <p className="text-xs text-muted-foreground">Counted</p>
              <p className="text-2xl font-bold" style={{ fontFamily: "Sora, sans-serif", color: "#2d8a9e" }}>{counted || "—"}</p>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Counted Quantity</Label>
            <Input type="number" placeholder="0" className="h-9 text-sm" value={counted}
              onChange={(e) => setCounted(e.target.value)} />
          </div>
          {variance !== null && variance !== 0 && (
            <div
              className="flex items-center justify-between p-2.5 rounded-xl text-sm"
              style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.3)" }}
            >
              <span className="text-xs font-semibold" style={{ color: "#d97706" }}>
                Variance ({variance > 0 ? "surplus" : "shortage"})
              </span>
              <span className="font-bold" style={{ color: "#d97706" }}>{variance > 0 ? "+" : ""}{variance}</span>
            </div>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={busy || counted === ""}
            style={{ background: "#2d8a9e", color: "white" }}>
            {busy ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving…</> : "Apply Count"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── New Transfer Modal ─────────────────────────────────────
function NewTransferModal({ open, onClose, products }: { open: boolean; onClose: () => void; products: InventoryItem[] }) {
  const queryClient = useQueryClient();
  const { data: branches = [] } = useQuery({
    queryKey: ["tenant-branches"],
    queryFn: () => listTenantBranches(),
    enabled: open,
  });
  const [productId, setProductId] = useState("");
  const [fromBranchId, setFromBranchId] = useState("");
  const [toBranchId, setToBranchId] = useState("");
  const [qty, setQty] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setBusy(true);
    setError(null);
    try {
      await createTransfer({
        data: { fromBranchId, toBranchId, productId, quantity: Number(qty) || 0 },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory-transfers"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
      ]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the transfer.");
    } finally {
      setBusy(false);
    }
  };

  const valid = productId && fromBranchId && toBranchId && fromBranchId !== toBranchId && Number(qty) > 0;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>New Stock Transfer</DialogTitle>
          <p className="text-xs text-muted-foreground">Move stock between branches</p>
        </DialogHeader>
        <div className="space-y-3 py-1">
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Product</Label>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select a product" /></SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id} className="text-sm">{p.name} · {p.qty} on hand</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">From</Label>
              <Select value={fromBranchId} onValueChange={setFromBranchId}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Source" /></SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id} className="text-sm">{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">To</Label>
              <Select value={toBranchId} onValueChange={setToBranchId}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Destination" /></SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id} className="text-sm">{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Quantity</Label>
            <Input type="number" placeholder="0" className="h-9 text-sm" value={qty}
              onChange={(e) => setQty(e.target.value)} />
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={busy || !valid}
            style={{ background: "#2d8a9e", color: "white" }}>
            {busy ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Sending…</> : <><ArrowLeftRight className="w-3 h-3 mr-1" /> Send Transfer</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReceiveTransferButton({ transfer }: { transfer: TransferRow }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  if (transfer.status === "RECEIVED") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" /> Received
      </span>
    );
  }

  const handleReceive = async () => {
    setBusy(true);
    try {
      await receiveTransfer({ data: { transferId: transfer.id } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory-transfers"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button size="sm" className="h-7 text-xs" disabled={busy} onClick={handleReceive}
      style={{ background: "#1a4a6e", color: "white" }}>
      {busy ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Receiving…</> : <><ArrowDownToLine className="w-3 h-3 mr-1" /> Receive</>}
    </Button>
  );
}

export default function Inventory() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [statusFilter, setStatusFilter] = useState("all");

  const [addProductOpen, setAddProductOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<InventoryItem | null>(null);
  const [adjustStockItem, setAdjustStockItem] = useState<InventoryItem | null>(null);
  const [deleteItem, setDeleteItem] = useState<InventoryItem | null>(null);
  const [purchaseOrderItem, setPurchaseOrderItem] = useState<ReorderItem | null>(null);

  const { data, isPending } = useQuery({
    queryKey: ["inventory"],
    queryFn: () => listInventory(),
  });
  const { data: procurementData, isPending: procurementPending } = useQuery({
    queryKey: ["inventory-procurement"],
    queryFn: () => listProcurementSnapshot(),
  });

  const items = (data?.rows ?? []).map(toItem);
  const reorderItems = procurementData?.reorderSuggestions ?? [];
  const stockMovements = procurementData?.stockMovements ?? [];
  const purchaseOrders = procurementData?.purchaseOrders ?? [];
  const filtered = items.filter((item) => {
    const matchSearch = item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.sku.toLowerCase().includes(search.toLowerCase());
    const matchCat = category === "All" || item.category === category;
    const matchStatus = statusFilter === "all" || item.status === statusFilter;
    return matchSearch && matchCat && matchStatus;
  });

  const totals = {
    total: data?.summary.totalSkus ?? 0,
    in_stock: data?.summary.inStock ?? 0,
    low: data?.summary.lowStock ?? 0,
    out: data?.summary.outOfStock ?? 0,
  };

  return (
    <AppLayout title="Inventory Management" subtitle="Stock levels, movements, and reordering">
      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {[
          { label: "Total Products (SKUs)", value: totals.total, icon: Package, color: "#2d8a9e", bg: "rgba(45,138,158,0.1)" },
          { label: "In Stock", value: totals.in_stock, icon: Package, color: "#22c55e", bg: "rgba(34,197,94,0.1)" },
          { label: "Low Stock", value: totals.low, icon: TrendingDown, color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
          { label: "Out of Stock", value: totals.out, icon: AlertTriangle, color: "#ef4444", bg: "rgba(239,68,68,0.1)" },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="shadow-sm">
              <CardContent className="p-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: s.bg }}>
                  <Icon className="w-4 h-4" style={{ color: s.color }} />
                </div>
                <div>
                  <div className="text-xl font-bold" style={{ fontFamily: "Sora, sans-serif", color: "#0c2340" }}>
                    {s.value}
                  </div>
                  <div className="text-xs text-muted-foreground">{s.label}</div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Tabs defaultValue="catalog">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <TabsList className="h-9">
            <TabsTrigger value="catalog" className="text-xs">All Products</TabsTrigger>
            <TabsTrigger value="movements" className="text-xs">Stock Movements</TabsTrigger>
            <TabsTrigger value="reorder" className="text-xs">Reordering</TabsTrigger>
          </TabsList>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" className="h-8 text-xs">
              <Upload className="w-3 h-3 mr-1" /> Import
            </Button>
            <Button variant="outline" size="sm" className="h-8 text-xs">
              <Download className="w-3 h-3 mr-1" /> Export CSV
            </Button>
            <Button size="sm" className="h-8 text-xs" style={{ background: "#2d8a9e", color: "white" }}
              onClick={() => setAddProductOpen(true)}>
              <Plus className="w-3 h-3 mr-1" /> Add Product
            </Button>
          </div>
        </div>

        <TabsContent value="catalog">
          <Card className="shadow-sm">
            {/* Filters */}
            <div className="p-3 border-b border-border flex flex-col sm:flex-row items-start sm:items-center gap-3 flex-wrap">
              <div className="relative flex-1 min-w-0 max-w-64">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search products..."
                  className="pl-8 h-8 text-xs"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="flex gap-2 flex-wrap">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={cn(
                      "text-xs px-3 py-1.5 rounded-lg font-medium transition-colors",
                      category === cat
                        ? "text-white"
                        : "text-muted-foreground hover:text-foreground bg-muted hover:bg-muted/80"
                    )}
                    style={category === cat ? { background: "#2d8a9e" } : {}}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 text-xs ml-auto">
                    <Filter className="w-3 h-3 mr-1" />
                    Stock
                    <ChevronDown className="w-3 h-3 ml-1" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  {[
                    { v: "all", l: "All Stock" },
                    { v: "in_stock", l: "In Stock" },
                    { v: "low", l: "Low Stock" },
                    { v: "out", l: "Out of Stock" },
                  ].map((s) => (
                    <DropdownMenuItem
                      key={s.v}
                      onClick={() => setStatusFilter(s.v)}
                      className={cn("text-xs", statusFilter === s.v && "font-semibold")}
                    >
                      {statusFilter === s.v && "✓ "}{s.l}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border" style={{ background: "#f8fafc" }}>
                    {["SKU", "Product", "Category", "Brand", "Price", "Quantity", "Availability", "Actions"].map((h) => (
                      <th
                        key={h}
                        className="text-left text-xs font-semibold text-muted-foreground px-4 py-3 whitespace-nowrap"
                      >
                        <span className="flex items-center gap-1">
                          {h}
                          {["Price", "Quantity"].includes(h) && <ArrowUpDown className="w-3 h-3" />}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-border hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <span className="text-xs font-mono font-semibold" style={{ color: "#2d8a9e" }}>
                          {item.sku}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt="" className="w-8 h-8 rounded-md object-cover flex-shrink-0 bg-muted" />
                          ) : (
                            <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center flex-shrink-0">
                              <Package className="w-4 h-4 text-muted-foreground/50" />
                            </div>
                          )}
                          <p className="font-medium text-foreground text-sm leading-tight">{item.name}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs px-2 py-1 rounded-lg bg-muted text-muted-foreground font-medium">
                          {item.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground">{item.brand}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-foreground">{item.price}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "text-sm font-bold",
                              item.status === "out"
                                ? "text-red-600"
                                : item.status === "low"
                                ? "text-amber-600"
                                : "text-foreground"
                            )}
                          >
                            {item.qty}
                          </span>
                          <span className="text-xs text-muted-foreground">/ {item.reorder} min</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StockDot status={item.status} />
                      </td>
                      <td className="px-4 py-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem className="text-xs" onClick={() => setEditProduct(item)}>
                              <Edit className="w-3 h-3 mr-2" /> Edit Product
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-xs" onClick={() => setAdjustStockItem(item)}>
                              <RefreshCw className="w-3 h-3 mr-2" /> Adjust Quantity
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-xs text-red-600" onClick={() => setDeleteItem(item)}>
                              <Trash2 className="w-3 h-3 mr-2" /> Delete Product
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {isPending ? (
                <div className="py-12 text-center text-muted-foreground text-sm">Loading inventory…</div>
              ) : filtered.length === 0 ? (
                <div className="py-12 flex flex-col items-center text-center text-sm">
                  <Package className="w-8 h-8 text-muted-foreground/50 mb-2" />
                  <p className="font-medium text-foreground">{items.length === 0 ? "No products yet" : "No matches"}</p>
                  <p className="text-muted-foreground">{items.length === 0 ? "Add your first product to get started." : "Try a different search or filter."}</p>
                </div>
              ) : null}
            </div>

            <div className="p-3 border-t border-border flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                Showing {filtered.length} of {items.length} products
              </span>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" className="h-7 text-xs" disabled>
                  Previous
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-xs w-7 p-0" style={{ background: "#2d8a9e", color: "white", border: "none" }}>
                  1
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-xs">
                  Next
                </Button>
              </div>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="movements">
          <Card className="shadow-sm">
            <div className="p-3 border-b border-border flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
                  Recent Stock Movements
                </h3>
                <p className="text-xs text-muted-foreground">Receipts, sales, and adjustments across this branch</p>
              </div>
              {stockMovements.length > 0 && (
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {stockMovements.length} recent
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border" style={{ background: "#f8fafc" }}>
                    {["Date", "Product", "Type", "Reason", "Change"].map((h) => (
                      <th
                        key={h}
                        className={cn(
                          "text-xs font-semibold text-muted-foreground px-4 py-3 whitespace-nowrap",
                          h === "Change" ? "text-right" : "text-left"
                        )}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {stockMovements.map((movement) => {
                    const meta = movementMeta(movement.movementType);
                    const Icon = meta.icon;
                    const positive = movement.quantityDelta >= 0;
                    return (
                      <tr key={movement.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                          {formatShortDate(movement.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-foreground text-sm leading-tight">{movement.productName}</p>
                          <span className="text-xs font-mono" style={{ color: "#2d8a9e" }}>{movement.sku}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded-full whitespace-nowrap"
                            style={{ background: meta.bg, color: meta.color }}
                          >
                            <Icon className="w-3 h-3" />
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {humanize(movement.reasonCode)}
                          {movement.referenceLabel ? ` · ${humanize(movement.referenceLabel)}` : ""}
                        </td>
                        <td
                          className="px-4 py-3 text-sm font-bold text-right whitespace-nowrap"
                          style={{ color: positive ? "#16a34a" : "#dc2626" }}
                        >
                          {positive ? "+" : ""}{movement.quantityDelta}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {procurementPending ? (
                <div className="py-12 text-center text-muted-foreground text-sm">Loading movement history…</div>
              ) : stockMovements.length === 0 ? (
                <div className="py-12 flex flex-col items-center text-center text-sm">
                  <ClipboardList className="w-8 h-8 text-muted-foreground/50 mb-2" />
                  <p className="font-medium text-foreground">No movement history yet</p>
                  <p className="text-muted-foreground">Receipts, sales, and adjustments will appear here.</p>
                </div>
              ) : null}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="reorder" className="space-y-4">
          {/* Reorder suggestions */}
          <Card className="shadow-sm">
            <div className="p-3 border-b border-border">
              <h3 className="text-sm font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
                Products to Reorder
              </h3>
              <p className="text-xs text-muted-foreground">
                {reorderItems.length} item{reorderItems.length === 1 ? "" : "s"} at or below their reorder point
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border" style={{ background: "#f8fafc" }}>
                    {["Product", "On Hand", "Reorder Pt", "Suggested", "Status", ""].map((h, i) => (
                      <th
                        key={h || `action-${i}`}
                        className={cn(
                          "text-xs font-semibold text-muted-foreground px-4 py-3 whitespace-nowrap",
                          i >= 1 && i <= 3 ? "text-center" : "text-left",
                          h === "" ? "text-right" : ""
                        )}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {reorderItems.map((item) => {
                    const openPo =
                      item.latestPurchaseOrder &&
                      item.latestPurchaseOrder.status !== "RECEIVED" &&
                      item.latestPurchaseOrder.status !== "CANCELLED";
                    return (
                      <tr key={item.productId} className="border-b border-border hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3">
                          <p className="font-medium text-foreground text-sm leading-tight">{item.productName}</p>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-mono" style={{ color: "#2d8a9e" }}>{item.sku}</span>
                            {openPo && item.latestPurchaseOrder && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(45,138,158,0.1)", color: "#2d8a9e" }}>
                                {item.latestPurchaseOrder.reference} pending
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className="text-sm font-bold"
                            style={{ color: item.status === "out_of_stock" ? "#dc2626" : "#d97706" }}
                          >
                            {item.onHandQuantity}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-muted-foreground">{item.reorderPoint}</td>
                        <td className="px-4 py-3 text-center text-sm font-bold" style={{ color: "#2d8a9e" }}>
                          {item.suggestedQuantity}
                        </td>
                        <td className="px-4 py-3">
                          <StockDot status={item.status === "out_of_stock" ? "out" : "low"} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            className="h-7 text-xs"
                            style={{ background: "#2d8a9e", color: "white" }}
                            onClick={() => setPurchaseOrderItem(item)}
                          >
                            <PackagePlus className="w-3 h-3 mr-1" /> Reorder
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {procurementPending ? (
                <div className="py-12 text-center text-muted-foreground text-sm">Loading reorder suggestions…</div>
              ) : reorderItems.length === 0 ? (
                <div className="py-12 flex flex-col items-center text-center text-sm">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500/60 mb-2" />
                  <p className="font-medium text-foreground">Nothing to reorder</p>
                  <p className="text-muted-foreground">All products are above their reorder point.</p>
                </div>
              ) : null}
            </div>
          </Card>

          {/* Purchase orders */}
          <Card className="shadow-sm">
            <div className="p-3 border-b border-border">
              <h3 className="text-sm font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
                Purchase Orders
              </h3>
              <p className="text-xs text-muted-foreground">Supplier orders raised from this branch</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border" style={{ background: "#f8fafc" }}>
                    {["PO #", "Supplier", "Items", "Ordered", "Status", ""].map((h, i) => (
                      <th
                        key={h || `po-action-${i}`}
                        className={cn(
                          "text-xs font-semibold text-muted-foreground px-4 py-3 whitespace-nowrap",
                          h === "" ? "text-right" : "text-left"
                        )}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {purchaseOrders.map((purchaseOrder) => {
                    const ordered = purchaseOrder.lines.reduce((sum, l) => sum + l.quantityOrdered, 0);
                    const received = purchaseOrder.lines.reduce((sum, l) => sum + l.quantityReceived, 0);
                    const status = poStatusStyle(purchaseOrder.status);
                    return (
                      <tr key={purchaseOrder.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3">
                          <span className="text-xs font-mono font-semibold" style={{ color: "#2d8a9e" }}>
                            {purchaseOrder.reference}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-foreground">{purchaseOrder.supplierName}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                          {purchaseOrder.lineCount} item{purchaseOrder.lineCount === 1 ? "" : "s"} · {received}/{ordered} units
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                          {formatShortDate(purchaseOrder.orderedAt ?? purchaseOrder.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="text-xs font-semibold px-2 py-1 rounded-full whitespace-nowrap"
                            style={{ background: status.bg, color: status.color }}
                          >
                            {status.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <ReceivePurchaseOrderButton purchaseOrder={purchaseOrder} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {procurementPending ? (
                <div className="py-12 text-center text-muted-foreground text-sm">Loading purchase orders…</div>
              ) : purchaseOrders.length === 0 ? (
                <div className="py-12 flex flex-col items-center text-center text-sm">
                  <Truck className="w-8 h-8 text-muted-foreground/50 mb-2" />
                  <p className="font-medium text-foreground">No purchase orders yet</p>
                  <p className="text-muted-foreground">Raise one from a reorder suggestion above.</p>
                </div>
              ) : null}
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modals */}
      <AddProductModal open={addProductOpen} onClose={() => setAddProductOpen(false)} />
      <EditProductModal key={editProduct?.id ?? "edit"} open={!!editProduct} onClose={() => setEditProduct(null)} item={editProduct} />
      <AdjustStockModal key={adjustStockItem?.id ?? "adjust"} open={!!adjustStockItem} onClose={() => setAdjustStockItem(null)} item={adjustStockItem} />
      <DeleteProductModal open={!!deleteItem} onClose={() => setDeleteItem(null)} item={deleteItem} />
      <CreatePurchaseOrderModal open={!!purchaseOrderItem} onClose={() => setPurchaseOrderItem(null)} item={purchaseOrderItem} />
    </AppLayout>
  );
}

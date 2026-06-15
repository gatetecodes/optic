import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { InventoryItemView } from "@/features/inventory/types";
import { readFileAsDataUrl } from "@/features/inventory/lib/read-file-as-data-url";
import { updateProduct } from "#/platform/catalog/server/product-mutations";

type ProductType = "STOCK" | "MADE_TO_ORDER" | "SERVICE";

const PRODUCT_TYPES: { value: ProductType; label: string }[] = [
  { value: "STOCK", label: "Stock" },
  { value: "MADE_TO_ORDER", label: "Made to Order" },
  { value: "SERVICE", label: "Service" },
];

function coerceProductType(raw: string): ProductType {
  if (raw === "MADE_TO_ORDER" || raw === "SERVICE") return raw;
  return "STOCK";
}

function getDefaultFormValues() {
  return {
    name: "",
    sku: "",
    brand: "",
    category: "Frames",
    productType: "STOCK" as ProductType,
    price: "",
    cost: "",
    qty: "",
    reorder: "",
  };
}

export function EditProductModal({
  open,
  onClose,
  item,
}: Readonly<{
  open: boolean;
  onClose: () => void;
  item: InventoryItemView | null;
}>) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [form, setForm] = useState(getDefaultFormValues);

  useEffect(() => {
    if (!item) {
      setForm(getDefaultFormValues());
      return;
    }

    setForm({
      name: item.name,
      sku: item.sku,
      brand: item.brand,
      category: item.category,
      productType: coerceProductType(item.productType),
      price: item.price == null ? "" : String(item.price),
      cost: item.cost == null ? "" : String(item.cost),
      qty: String(item.qty),
      reorder: String(item.reorder),
    });
  }, [item]);

  const onPickImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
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
          category: form.category,
          productType: form.productType,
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
                <img src={imagePreview} alt="Preview" className="w-14 h-14 rounded-lg object-cover shrink-0" />
              ) : (
                <div className="w-14 h-14 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <ImagePlus className="w-5 h-5 text-muted-foreground" />
                </div>
              )}
              <div className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Click to upload</span>
                <br />
                Replace product image
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={onPickImage} />
            </label>
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Product Name</Label>
            <Input className="h-9 text-sm" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">SKU Code</Label>
            <Input className="h-9 text-sm font-mono" value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Brand</Label>
            <Input className="h-9 text-sm" value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Category</Label>
            <Select value={form.category} onValueChange={(value) => setForm({ ...form, category: value })}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["Frames", "Lenses", "Contact Lenses", "Accessories"].map((cat) => (
                  <SelectItem key={cat} value={cat} className="text-sm">{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Product Type</Label>
            <Select value={form.productType} onValueChange={(value) => setForm({ ...form, productType: value as ProductType })}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PRODUCT_TYPES.map((pt) => (
                  <SelectItem key={pt.value} value={pt.value} className="text-sm">{pt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Selling Price <span className="ml-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">RWF</span></Label>
            <NumberInput className="h-9 text-sm" value={form.price} onValueChange={(value) => setForm({ ...form, price: value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Cost Price <span className="ml-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">RWF</span></Label>
            <NumberInput className="h-9 text-sm" value={form.cost} onValueChange={(value) => setForm({ ...form, cost: value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Current Quantity</Label>
            <NumberInput className="h-9 text-sm" value={form.qty} onValueChange={(value) => setForm({ ...form, qty: value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Reorder Point</Label>
            <NumberInput className="h-9 text-sm" value={form.reorder} onValueChange={(value) => setForm({ ...form, reorder: value })} />
          </div>
        </div>
        {error ? <p className="text-xs text-red-600 px-1">{error}</p> : null}
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving} style={{ background: "#1a4a6e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</> : <><Save className="w-3 h-3 mr-1" /> Save Changes</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

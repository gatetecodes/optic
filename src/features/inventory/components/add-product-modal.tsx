import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { readFileAsDataUrl } from "@/features/inventory/lib/read-file-as-data-url";
import { createProduct } from "#/platform/catalog/server/product-mutations";

type ProductType = "STOCK" | "MADE_TO_ORDER" | "SERVICE";

const CATEGORIES = ["Frames", "Lenses", "Contact Lenses", "Accessories"];
const PRODUCT_TYPES: { value: ProductType; label: string; description: string }[] = [
  { value: "STOCK", label: "Stock", description: "Off-the-shelf item taken from inventory" },
  { value: "MADE_TO_ORDER", label: "Made to Order", description: "Custom item sent to the lab for fabrication" },
  { value: "SERVICE", label: "Service", description: "Labour or consultation — no inventory tracked" },
];

function defaultTypeForCategory(category: string): ProductType {
  return category === "Lenses" ? "MADE_TO_ORDER" : "STOCK";
}

const EMPTY_FORM = {
  name: "", sku: "", category: "Frames", productType: "STOCK" as ProductType,
  brand: "", price: "", cost: "", qty: "", reorder: "",
};

export function AddProductModal({ open, onClose }: Readonly<{ open: boolean; onClose: () => void }>) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const handleCategoryChange = (value: string) => {
    setForm((prev) => ({ ...prev, category: value, productType: defaultTypeForCategory(value) }));
  };

  const onPickImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) setImagePreview(await readFileAsDataUrl(file));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await createProduct({ data: { ...form, imageDataUrl: imagePreview } });
      await queryClient.invalidateQueries({ queryKey: ["inventory"] });
      setForm(EMPTY_FORM);
      setImagePreview(null);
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
                <img src={imagePreview} alt="Preview" className="w-14 h-14 rounded-lg object-cover shrink-0" />
              ) : (
                <div className="w-14 h-14 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <ImagePlus className="w-5 h-5 text-muted-foreground" />
                </div>
              )}
              <div className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Click to upload</span>
                <br />
                PNG or JPG, up to 5MB
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={onPickImage} />
            </label>
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Product Name</Label>
            <Input placeholder="e.g. Ray-Ban RB3025 Aviator" className="h-9 text-sm" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">SKU Code (Optional)</Label>
            <Input placeholder="Leave blank to auto-generate" className="h-9 text-sm font-mono" value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Brand</Label>
            <Input placeholder="Ray-Ban, Zeiss..." className="h-9 text-sm" value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Category</Label>
            <Select value={form.category} onValueChange={handleCategoryChange}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((category) => (
                  <SelectItem key={category} value={category} className="text-sm">{category}</SelectItem>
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
                  <SelectItem key={pt.value} value={pt.value} className="text-sm">
                    <span>{pt.label}</span>
                    <span className="ml-1 text-[10px] text-muted-foreground">{pt.description}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Current Quantity</Label>
            <NumberInput placeholder="0" className="h-9 text-sm" value={form.qty} onValueChange={(value) => setForm({ ...form, qty: value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Selling Price <span className="ml-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">RWF</span></Label>
            <NumberInput placeholder="149,500" className="h-9 text-sm" value={form.price} onValueChange={(value) => setForm({ ...form, price: value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Cost Price <span className="ml-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">RWF</span></Label>
            <NumberInput placeholder="65,000" className="h-9 text-sm" value={form.cost} onValueChange={(value) => setForm({ ...form, cost: value })} />
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Reorder Point</Label>
            <NumberInput placeholder="5" className="h-9 text-sm" value={form.reorder} onValueChange={(value) => setForm({ ...form, reorder: value })} />
          </div>
        </div>
        {error ? <p className="text-xs text-red-600 px-1">{error}</p> : null}
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving || !form.name.trim()} style={{ background: "#2d8a9e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</> : <><Plus className="w-3 h-3 mr-1" /> Add Product</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

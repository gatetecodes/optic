import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DateOfBirthPicker } from "@/components/ui/date-of-birth-picker";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneInput as PhoneNumberInput } from "@/components/ui/phone-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EMPTY_PATIENT_FORM } from "@/features/customers/types";
import { createCustomer } from "#/platform/customers/server/customer-mutations";

const DISTRICTS = ["Gasabo", "Kicukiro", "Nyarugenge", "Huye", "Musanze", "Rubavu", "Muhanga", "Nyagatare", "Rwamagana", "Kamonyi"];

export function NewPatientModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_PATIENT_FORM);

  const handleClose = () => {
    if (!saving) {
      setForm(EMPTY_PATIENT_FORM);
      setError(null);
    }
    onClose();
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await createCustomer({
        data: {
          firstName: form.firstName,
          lastName: form.lastName,
          dob: form.dob,
          phone: form.phone,
          email: form.email,
          district: form.district,
          nid: form.nid,
          tier: form.tier,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
      setForm(EMPTY_PATIENT_FORM);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add patient.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => (!nextOpen ? handleClose() : undefined)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Add New Patient</DialogTitle>
          <p className="text-xs text-muted-foreground">Register a new patient in the system</p>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="space-y-1">
            <Label className="text-xs font-semibold">First Name</Label>
            <Input placeholder="Claudette" className="h-9 text-sm" value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Last Name</Label>
            <Input placeholder="Uwimana" className="h-9 text-sm" value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Date of Birth</Label>
            <DateOfBirthPicker className="w-full" value={form.dob} onChange={(value) => setForm({ ...form, dob: value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">National ID (NID)</Label>
            <Input placeholder="1199080012345678" className="h-9 text-sm" value={form.nid} onChange={(event) => setForm({ ...form, nid: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Phone</Label>
            <PhoneNumberInput placeholder="788 000 000" className="h-9" value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Email</Label>
            <Input placeholder="name@email.rw" type="email" className="h-9 text-sm" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">District</Label>
            <Select value={form.district} onValueChange={(value) => setForm({ ...form, district: value })}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select a district" /></SelectTrigger>
              <SelectContent>
                {DISTRICTS.map((district) => (
                  <SelectItem key={district} value={district} className="text-sm">{district}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Customer Tier</Label>
            <Select value={form.tier} onValueChange={(value) => setForm({ ...form, tier: value })}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Silver" className="text-sm">Silver</SelectItem>
                <SelectItem value="Gold" className="text-sm">Gold</SelectItem>
                <SelectItem value="Platinum" className="text-sm">Platinum</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {error ? <p className="text-xs text-red-600 px-1">{error}</p> : null}
        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={handleClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving || !form.firstName || !form.lastName} style={{ background: "#2d8a9e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</> : <><Plus className="w-3 h-3 mr-1" /> Add Patient</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

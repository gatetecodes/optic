import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DateOfBirthPicker } from "@/components/ui/date-of-birth-picker";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneInput as PhoneNumberInput } from "@/components/ui/phone-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Patient } from "@/features/customers/types";
import { updateCustomer } from "#/platform/customers/server/customer-mutations";

const DISTRICTS = ["Gasabo", "Kicukiro", "Nyarugenge", "Huye", "Musanze", "Rubavu", "Muhanga", "Nyagatare", "Rwamagana", "Kamonyi"];

export function EditPatientModal({
  open,
  onClose,
  patient,
}: {
  open: boolean;
  onClose: () => void;
  patient: Patient;
}) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: patient.name,
    dob: patient.dob === "—" ? "" : patient.dob,
    phone: patient.phone === "—" ? "" : patient.phone,
    email: patient.email === "—" ? "" : patient.email,
    district: patient.district,
    nid: patient.nid,
    tier: patient.tier,
  });

  useEffect(() => {
    setForm({
      name: patient.name,
      dob: patient.dob === "—" ? "" : patient.dob,
      phone: patient.phone === "—" ? "" : patient.phone,
      email: patient.email === "—" ? "" : patient.email,
      district: patient.district,
      nid: patient.nid,
      tier: patient.tier,
    });
    setError(null);
    setSaving(false);
  }, [patient, open]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await updateCustomer({
        data: {
          id: patient.id,
          name: form.name,
          dob: form.dob,
          phone: form.phone,
          email: form.email,
          district: form.district === "—" ? "" : form.district,
          tier: form.tier,
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["customers"] }),
        queryClient.invalidateQueries({ queryKey: ["customer", patient.id] }),
      ]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "Sora, sans-serif" }}>Edit Patient Details</DialogTitle>
          <p className="text-xs text-muted-foreground">Update patient profile information</p>
        </DialogHeader>
        <div className="flex items-center gap-3 p-3 rounded-xl mb-1" style={{ background: "rgba(45,138,158,0.07)" }}>
          <Avatar className="w-10 h-10">
            <AvatarImage src={patient.avatar} />
            <AvatarFallback style={{ background: "#1a4a6e", color: "white" }} className="text-sm">{patient.initials}</AvatarFallback>
          </Avatar>
          <div>
            <p className="text-sm font-semibold">{patient.name}</p>
            <p className="text-xs text-muted-foreground">Patient ID: {patient.code}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 py-1">
          <div className="col-span-2 space-y-1">
            <Label className="text-xs font-semibold">Full Name</Label>
            <Input className="h-9 text-sm" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Date of Birth</Label>
            <DateOfBirthPicker className="w-full" value={form.dob} onChange={(value) => setForm({ ...form, dob: value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Phone</Label>
            <PhoneNumberInput className="h-9" value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Email</Label>
            <Input className="h-9 text-sm" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">District</Label>
            <Select value={form.district} onValueChange={(value) => setForm({ ...form, district: value })}>
              <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {DISTRICTS.map((district) => (
                  <SelectItem key={district} value={district} className="text-sm">{district}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Tier</Label>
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
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving} style={{ background: "#1a4a6e", color: "white" }}>
            {saving ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</> : <><Save className="w-3 h-3 mr-1" /> Save Details</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { TIER_COLOR } from "@/features/pos/types";
import { searchPosCustomers } from "#/platform/catalog/server/pos-data";
import type { PosCustomer } from "#/platform/catalog/server/pos-data";

export function ChangePatientModal({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (patient: PosCustomer) => void;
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
          <Input
            placeholder="Search customer..."
            className="pl-8 h-8 text-xs"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          {isPending ? (
            <p className="py-6 text-center text-xs text-muted-foreground">Searching…</p>
          ) : results.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">No customers found.</p>
          ) : (
            results.map((patient) => (
              <button
                key={patient.id}
                onClick={() => {
                  onSelect(patient);
                  onClose();
                }}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-muted transition-colors text-left"
              >
                <Avatar className="w-9 h-9 flex-shrink-0">
                  <AvatarFallback style={{ background: "#1a4a6e", color: "white" }} className="text-xs">
                    {patient.initials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{patient.name}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {patient.code ?? "—"}
                    {patient.phone ? ` · ${patient.phone}` : ""}
                  </p>
                </div>
                {patient.tier ? (
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                    style={{ background: "rgba(45,138,158,0.1)", color: TIER_COLOR[patient.tier] ?? "#64748b" }}
                  >
                    {patient.tier}
                  </span>
                ) : null}
              </button>
            ))
          )}
        </div>
        <DialogFooter className="mt-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

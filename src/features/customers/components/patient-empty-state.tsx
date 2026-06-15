import { User } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

export function PatientEmptyState() {
  return (
    <Card className="shadow-sm">
      <CardContent className="py-20 flex flex-col items-center justify-center text-center">
        <User className="w-10 h-10 text-muted-foreground/40 mb-3" />
        <p className="text-base font-semibold text-foreground">No patient selected</p>
        <p className="text-sm text-muted-foreground">
          Select a patient from the list to view their profile.
        </p>
      </CardContent>
    </Card>
  );
}

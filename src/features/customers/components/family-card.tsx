import { Plus, Users } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function FamilyCard() {
  return (
    <Card className="shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2" style={{ fontFamily: "Sora, sans-serif" }}>
          <Users className="w-4 h-4" style={{ color: "#2d8a9e" }} />
          Family
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-2">
        <p className="py-4 text-center text-xs text-muted-foreground">No linked family members.</p>
        <button
          className="w-full flex items-center gap-2 py-2 text-xs font-medium rounded-lg hover:bg-muted transition-colors"
          style={{ color: "#2d8a9e" }}
        >
          <Plus className="w-3.5 h-3.5" /> Add family member
        </button>
      </CardContent>
    </Card>
  );
}

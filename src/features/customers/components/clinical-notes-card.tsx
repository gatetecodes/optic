import { FileText, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/features/customers/utils";
import type { CustomerNoteRow } from "#/platform/customers/server/list-customers";

export function ClinicalNotesCard({
  notes,
  onAddNote,
}: {
  notes: CustomerNoteRow[];
  onAddNote: () => void;
}) {
  return (
    <Card className="shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2" style={{ fontFamily: "Sora, sans-serif" }}>
          <FileText className="w-4 h-4" style={{ color: "#2d8a9e" }} />
          Clinical Notes
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="space-y-2">
          {notes.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">No clinical notes yet.</p>
          ) : (
            notes.map((note) => (
              <div key={note.id} className="p-2.5 rounded-lg bg-muted/50 border border-border">
                <p className="text-[10px] text-muted-foreground font-semibold mb-1">
                  {formatDate(note.date)}
                </p>
                <p className="text-xs text-foreground">{note.text}</p>
              </div>
            ))
          )}
          <Button
            variant="ghost"
            size="sm"
            className="w-full h-7 text-xs"
            style={{ color: "#2d8a9e" }}
            onClick={onAddNote}
          >
            <Plus className="w-3 h-3 mr-1" /> Add Note
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

import { Calendar, Edit2, Eye, Mail, Phone, Star, User } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Patient } from "@/features/customers/types";
import { formatDateOfBirth, getTierColor } from "@/features/customers/utils";

export function PatientProfileHeader({
  onEditProfile,
  onViewOrders,
  patient,
}: {
  onEditProfile: () => void;
  onViewOrders: () => void;
  patient: Patient;
}) {
  const tier = getTierColor(patient.tier);

  return (
    <Card className="shadow-sm">
      <CardContent className="p-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <Avatar className="w-14 h-14 flex-shrink-0">
            <AvatarImage src={patient.avatar} />
            <AvatarFallback style={{ background: "#1a4a6e", color: "white" }} className="text-xl">
              {patient.initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h2 className="text-xl font-bold text-foreground" style={{ fontFamily: "Sora, sans-serif" }}>
                {patient.name}
              </h2>
              <span
                className="text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1"
                style={{ background: tier.bg, color: tier.text, border: `1px solid ${tier.border}` }}
              >
                <Star className="w-3 h-3" />
                {patient.tier} Member
              </span>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <User className="w-3 h-3" /> {patient.code}
              </span>
              <span className="flex items-center gap-1">
                <Phone className="w-3 h-3" /> {patient.phone}
              </span>
              <span className="flex items-center gap-1">
                <Mail className="w-3 h-3" /> {patient.email}
              </span>
              {patient.dob !== "—" ? (
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> DOB: {formatDateOfBirth(patient.dob)}
                  {patient.age !== "—" ? ` · ${patient.age}` : ""}
                </span>
              ) : null}
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Last visit: {patient.lastVisit}
              </span>
            </div>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onViewOrders}>
              <Eye className="w-3 h-3 mr-1" /> View Orders
            </Button>
            <Button
              size="sm"
              className="h-8 text-xs"
              style={{ background: "#1a4a6e", color: "white" }}
              onClick={onEditProfile}
            >
              <Edit2 className="w-3 h-3 mr-1" /> Edit Profile
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

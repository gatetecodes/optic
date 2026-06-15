import type {
  CustomerListItem,
} from "#/platform/customers/server/list-customers";

import type { Patient } from "@/features/customers/types";

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateOfBirth(value: string | null | undefined): string {
  if (!value) return "—";

  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return "—";

  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function calculateAge(value: string | null | undefined): string {
  if (!value) return "—";

  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return "—";

  const today = new Date();
  let age = today.getFullYear() - year;
  const hasHadBirthday =
    today.getMonth() > month - 1 ||
    (today.getMonth() === month - 1 && today.getDate() >= day);

  if (!hasHadBirthday) age -= 1;

  return age >= 0 ? `${age} yrs` : "—";
}

export function toPatient(customer: CustomerListItem): Patient {
  return {
    id: customer.id,
    code: customer.code ?? "—",
    name: customer.name,
    initials: customer.initials,
    email: customer.email ?? "—",
    phone: customer.phone ?? "—",
    tier: customer.tier ?? "Silver",
    district: customer.district ?? "—",
    lastVisit: formatDate(customer.lastVisit),
    age: calculateAge(customer.dob),
    dob: customer.dob ?? "—",
    nid: "—",
  };
}

const tierColors = {
  Platinum: { bg: "rgba(139,92,246,0.1)", text: "#7c3aed", border: "rgba(139,92,246,0.3)" },
  Gold: { bg: "rgba(245,158,11,0.1)", text: "#d97706", border: "rgba(245,158,11,0.3)" },
  Silver: { bg: "rgba(148,163,184,0.1)", text: "#64748b", border: "rgba(148,163,184,0.3)" },
} as const;

export function getTierColor(tier: string) {
  return Object.prototype.hasOwnProperty.call(tierColors, tier)
    ? tierColors[tier as keyof typeof tierColors]
    : tierColors.Silver;
}

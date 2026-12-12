import type { StaffRole, UserRole } from "@/lib/auth-types";

export type AdminSectionSlug =
  | "pacientes"
  | "packs"
  | "avisos-pago"
  | "calendarios"
  | "asistencia"
  | "feriados"
  | "cupos"
  | "categorias"
  | "equipo"
  | "personal";

export type AdminAction =
  | "patients.manage"
  | "packs.manage"
  | "payment-notifications.manage"
  | "calendar.manage"
  | "attendance.manage"
  | "closures.manage"
  | "capacity.manage"
  | "categories.manage"
  | "team.manage"
  | "staff.manage";

export type AdminSection = {
  slug: AdminSectionSlug;
  label: string;
};

const sharedSections: readonly AdminSection[] = [
  { slug: "pacientes", label: "Pacientes" },
  { slug: "packs", label: "Packs" },
  { slug: "avisos-pago", label: "Avisos de pago" },
  { slug: "calendarios", label: "Calendarios" },
  { slug: "asistencia", label: "Asistencia" },
];

const ownerSections: readonly AdminSection[] = [
  ...sharedSections,
  { slug: "feriados", label: "Feriados" },
  { slug: "cupos", label: "Cupos" },
  { slug: "categorias", label: "Categorías" },
  { slug: "equipo", label: "Equipo" },
  { slug: "personal", label: "Usuarios del personal" },
];

export const ADMIN_PERMISSIONS: Record<
  StaffRole,
  { sections: readonly AdminSection[]; actions: readonly AdminAction[] }
> = {
  SECRETARIA: {
    sections: sharedSections,
    actions: [
      "patients.manage",
      "packs.manage",
      "payment-notifications.manage",
      "calendar.manage",
      "attendance.manage",
    ],
  },
  DUENO: {
    sections: ownerSections,
    actions: [
      "patients.manage",
      "packs.manage",
      "payment-notifications.manage",
      "calendar.manage",
      "attendance.manage",
      "closures.manage",
      "capacity.manage",
      "categories.manage",
      "team.manage",
      "staff.manage",
    ],
  },
};

export const OWNER_ONLY_ACTIONS: readonly AdminAction[] = [
  "closures.manage",
  "capacity.manage",
  "categories.manage",
  "team.manage",
  "staff.manage",
];

export class AdminAuthorizationError extends Error {
  constructor() {
    super("No tenés permiso para realizar esta acción.");
    this.name = "AdminAuthorizationError";
  }
}

export function getAdminSections(role: UserRole) {
  return role === "PACIENTE" ? [] : ADMIN_PERMISSIONS[role].sections;
}

export function isAdminSectionSlug(value: string): value is AdminSectionSlug {
  return ownerSections.some((section) => section.slug === value);
}

export function getAdminSection(slug: AdminSectionSlug) {
  return ownerSections.find((section) => section.slug === slug)!;
}

export function canAccessAdminSection(
  role: UserRole,
  section: AdminSectionSlug,
) {
  return getAdminSections(role).some((item) => item.slug === section);
}

export function assertAdminAction(role: UserRole, action: AdminAction) {
  if (
    role === "PACIENTE" ||
    !ADMIN_PERMISSIONS[role].actions.includes(action)
  ) {
    throw new AdminAuthorizationError();
  }
}

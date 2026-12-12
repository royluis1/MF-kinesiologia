import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  assertAdminAction,
  canAccessAdminSection,
  type AdminAction,
  type AdminSectionSlug,
} from "@/lib/admin-permissions";
import { getPrismaClient } from "@/lib/prisma";
import { consumeSensitiveActionRateLimit } from "@/lib/rate-limit";

const actionLimits: Partial<
  Record<AdminAction, { maximumAttempts: number; windowMilliseconds: number }>
> = {
  "patients.manage": { maximumAttempts: 20, windowMilliseconds: 60_000 },
  "packs.manage": { maximumAttempts: 10, windowMilliseconds: 60_000 },
  "payment-notifications.manage": {
    maximumAttempts: 20,
    windowMilliseconds: 60_000,
  },
  "calendar.manage": { maximumAttempts: 20, windowMilliseconds: 60_000 },
  "attendance.manage": { maximumAttempts: 60, windowMilliseconds: 60_000 },
  "closures.manage": { maximumAttempts: 5, windowMilliseconds: 60_000 },
  "schedules.manage": { maximumAttempts: 20, windowMilliseconds: 60_000 },
  "capacity.manage": { maximumAttempts: 10, windowMilliseconds: 60_000 },
  "categories.manage": { maximumAttempts: 20, windowMilliseconds: 60_000 },
  "plans.manage": { maximumAttempts: 20, windowMilliseconds: 60_000 },
  "team.manage": { maximumAttempts: 20, windowMilliseconds: 60_000 },
  "packs.reactivate": { maximumAttempts: 5, windowMilliseconds: 60_000 },
  "staff.manage": { maximumAttempts: 5, windowMilliseconds: 60_000 },
};

export async function requireActiveStaff() {
  const session = await auth();
  if (!session?.user.id) {
    redirect("/ingresar?callbackUrl=%2Fadmin");
  }

  const prisma = getPrismaClient();
  const [user, staff] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { activo: true, email: true, nombre: true },
    }),
    prisma.personalAutorizado.findUnique({
      where: { email: session.user.email?.toLowerCase() ?? "" },
      select: { activo: true, rol: true },
    }),
  ]);

  if (!user?.activo || !user.email || !staff?.activo) {
    redirect("/sin-acceso");
  }

  return {
    id: session.user.id,
    email: user.email,
    nombre: user.nombre ?? user.email,
    rol: staff.rol,
  };
}

export async function requireAdminSection(section: AdminSectionSlug) {
  const staff = await requireActiveStaff();
  if (!canAccessAdminSection(staff.rol, section)) {
    redirect("/sin-acceso");
  }
  return staff;
}

export async function requireAdminAction(action: AdminAction) {
  const staff = await requireActiveStaff();
  assertAdminAction(staff.rol, action);
  const limit = actionLimits[action];
  if (limit) {
    const result = await consumeSensitiveActionRateLimit(
      `admin:${action}`,
      staff.id,
      limit.maximumAttempts,
      limit.windowMilliseconds,
    );
    if (!result.allowed) {
      redirect(`/admin/limite?segundos=${result.retryAfterSeconds}`);
    }
  }
  return staff;
}

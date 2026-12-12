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
  return staff;
}

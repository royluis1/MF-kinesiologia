import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getPrismaClient } from "@/lib/prisma";

export async function requirePatient(callbackUrl: string) {
  const session = await auth();
  if (!session?.user.id) {
    redirect(`/ingresar?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  const user = await getPrismaClient().user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      nombre: true,
      celular: true,
      rol: true,
      activo: true,
      perfilPaciente: { select: { nivelPilates: true } },
    },
  });

  if (!user?.activo || user.rol !== "PACIENTE") {
    redirect("/sin-acceso");
  }

  if (!user.nombre?.trim() || !user.celular?.trim()) {
    redirect(
      `/perfil/completar?callbackUrl=${encodeURIComponent(callbackUrl)}`,
    );
  }

  return {
    id: user.id,
    email: user.email,
    nombre: user.nombre,
    celular: user.celular,
    nivelPilates: user.perfilPaciente?.nivelPilates ?? null,
  };
}

"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { safeInternalRedirect } from "@/lib/internal-redirect";
import { getPrismaClient } from "@/lib/prisma";

const profileSchema = z.object({
  nombre: z.string().trim().min(2, "Ingresá tu nombre.").max(150),
  celular: z.string().trim().min(6, "Ingresá un celular válido.").max(30),
});

export type ProfileFormState = {
  error?: string;
};

export async function savePatientProfile(
  _previousState: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const parsed = profileSchema.safeParse({
    nombre: formData.get("nombre"),
    celular: formData.get("celular"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisá los datos." };
  }

  const session = await auth();
  if (!session?.user.id) {
    redirect("/ingresar");
  }

  const prisma = getPrismaClient();
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { activo: true, rol: true },
  });

  if (!user?.activo) {
    redirect("/sin-acceso");
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: session.user.id },
      data: {
        nombre: parsed.data.nombre,
        celular: parsed.data.celular,
      },
    });

    if (user.rol === "PACIENTE") {
      await tx.perfilPaciente.upsert({
        where: { userId: session.user.id },
        update: {},
        create: { userId: session.user.id },
      });
    }
  });

  const callbackUrl = safeInternalRedirect(formData.get("callbackUrl"));
  redirect(callbackUrl);
}

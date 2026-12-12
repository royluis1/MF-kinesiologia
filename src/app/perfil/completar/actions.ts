"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { safeInternalRedirect } from "@/lib/internal-redirect";
import { getPrismaClient } from "@/lib/prisma";
import { consumeSensitiveActionRateLimit } from "@/lib/rate-limit";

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
  const session = await auth();
  if (!session?.user.id) {
    redirect("/ingresar");
  }

  const rateLimit = await consumeSensitiveActionRateLimit(
    "patient:profile",
    session.user.id,
    10,
    60 * 60_000,
  );
  if (!rateLimit.allowed) {
    return {
      error: `Demasiados intentos. Esperá ${rateLimit.retryAfterSeconds} segundos y volvé a intentar.`,
    };
  }

  const parsed = profileSchema.safeParse({
    nombre: formData.get("nombre"),
    celular: formData.get("celular"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisá los datos." };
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

  const callback = z
    .string()
    .max(2048)
    .safeParse(formData.get("callbackUrl"));
  const callbackUrl = safeInternalRedirect(
    callback.success ? callback.data : null,
  );
  redirect(callbackUrl);
}

"use server";

import { revalidatePath } from "next/cache";
import { requirePatient } from "@/lib/patient-auth";
import { getPrismaClient } from "@/lib/prisma";
import { consumeSensitiveActionRateLimit } from "@/lib/rate-limit";

export type PaymentNoticeActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

export async function notifyPaymentAction(
  previousState: PaymentNoticeActionState,
  formData: FormData,
): Promise<PaymentNoticeActionState> {
  void previousState;
  void formData;
  const patient = await requirePatient("/perfil");
  const rateLimit = await consumeSensitiveActionRateLimit(
    "patient:payment-notice",
    patient.id,
    3,
    10 * 60_000,
  );
  if (!rateLimit.allowed) {
    return {
      status: "error",
      message: `Ya se alcanzó el límite de avisos. Esperá ${rateLimit.retryAfterSeconds} segundos.`,
    };
  }
  const prisma = getPrismaClient();
  const lockKey = `aviso-pago:${patient.id}`;

  const created = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))
    `;

    const existing = await tx.avisoPago.findFirst({
      where: { userId: patient.id, estado: "PENDIENTE" },
      select: { id: true },
    });
    if (existing) {
      return false;
    }

    await tx.avisoPago.create({ data: { userId: patient.id } });
    await tx.logAuditoria.create({
      data: {
        quienId: patient.id,
        que: "AVISO_PAGO_CREADO",
      },
    });
    return true;
  });

  revalidatePath("/perfil");
  revalidatePath("/admin/avisos-pago");
  return {
    status: "success",
    message: created
      ? "Ya avisamos a secretaría que pagaste. Te contactamos para activar tu pack."
      : "Secretaría ya tiene un aviso pendiente sobre tu pago.",
  };
}

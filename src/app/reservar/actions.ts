"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { BookingRuleError } from "@/lib/reservations/domain";
import { reservar, cancelar } from "@/lib/reservations/server";
import { requirePatient } from "@/lib/patient-auth";

export type ReservationActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

const reservationSchema = z.object({
  categoriaId: z.string().uuid("Elegí una categoría válida."),
  inicio: z.string().datetime("Elegí un horario válido."),
});

export async function createReservationAction(
  _previousState: ReservationActionState,
  formData: FormData,
): Promise<ReservationActionState> {
  const returnTo =
    formData.get("returnTo") === "/reservar/pilates"
      ? "/reservar/pilates"
      : "/reservar/kinesiologia";
  const patient = await requirePatient(returnTo);
  const parsed = reservationSchema.safeParse({
    categoriaId: formData.get("categoriaId"),
    inicio: formData.get("inicio"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá el horario elegido.",
    };
  }

  try {
    const reservation = await reservar(
      { id: patient.id },
      { id: parsed.data.categoriaId },
      new Date(parsed.data.inicio),
    );
    revalidatePath("/perfil");
    revalidatePath("/mis-turnos");
    revalidatePath("/reservar/kinesiologia");
    revalidatePath("/reservar/pilates");

    return {
      status: "success",
      message: `Listo, reservaste tu turno para ${reservation.fechaHoraInicio.toLocaleString(
        "es-AR",
        { timeZone: "America/Argentina/Buenos_Aires" },
      )}.`,
    };
  } catch (error) {
    if (error instanceof BookingRuleError) {
      revalidatePath(returnTo);
      return { status: "error", message: error.message };
    }
    throw error;
  }
}

const reservationIdSchema = z.string().uuid("La reserva no es válida.");

export async function cancelReservationAction(
  _previousState: ReservationActionState,
  formData: FormData,
): Promise<ReservationActionState> {
  const patient = await requirePatient("/mis-turnos");
  const parsed = reservationIdSchema.safeParse(formData.get("reservaId"));
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá la reserva.",
    };
  }

  try {
    await cancelar({ id: parsed.data }, { userId: patient.id, tipo: "PACIENTE" });
    revalidatePath("/perfil");
    revalidatePath("/reservar/kinesiologia");
    revalidatePath("/reservar/pilates");
    return {
      status: "success",
      message: "Turno cancelado. La clase volvió a tu pack.",
    };
  } catch (error) {
    if (error instanceof BookingRuleError) {
      return { status: "error", message: error.message };
    }
    throw error;
  }
}

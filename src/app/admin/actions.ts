"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { RolPersonal } from "@/generated/prisma/client";
import {
  AdminAuthorizationError,
  assertAdminAction,
} from "@/lib/admin-permissions";
import { requireAdminAction } from "@/lib/admin-auth";
import { getPrismaClient } from "@/lib/prisma";
import { safeInternalRedirect } from "@/lib/internal-redirect";
import {
  addDays,
  BookingRuleError,
  localDateTimeToInstant,
} from "@/lib/reservations/domain";
import {
  cancelar,
  marcarAsistencia,
  reprogramar,
  reservarComoPersonal,
} from "@/lib/reservations/server";

export type AdminMutationState = {
  status: "idle" | "success" | "error";
  message: string;
};

const patientIdSchema = z.string().uuid("Elegí un paciente válido.");
const reservationIdSchema = z.string().uuid("El turno no es válido.");

export async function createPatientAction(
  _previousState: AdminMutationState,
  formData: FormData,
): Promise<AdminMutationState> {
  const actor = await requireAdminAction("patients.manage");
  const parsed = z
    .object({
      nombre: z.string().trim().min(2, "Ingresá el nombre.").max(150),
      celular: z.string().trim().min(6, "Ingresá un celular válido.").max(30),
    })
    .safeParse({
      nombre: formData.get("nombre"),
      celular: formData.get("celular"),
    });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá los datos.",
    };
  }

  await getPrismaClient().$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: null,
        nombre: parsed.data.nombre,
        celular: parsed.data.celular,
        rol: "PACIENTE",
        perfilPaciente: { create: {} },
      },
      select: { id: true },
    });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "PACIENTE_SIN_CUENTA_CREADO",
        detalle: { pacienteId: created.id },
      },
    });
  });

  revalidatePath("/admin/pacientes");
  return {
    status: "success",
    message: "Paciente creado. Ya podés seleccionarlo para anotarlo en un turno.",
  };
}

export async function saveAdministrativeNoteAction(
  _previousState: AdminMutationState,
  formData: FormData,
): Promise<AdminMutationState> {
  const actor = await requireAdminAction("patients.manage");
  const parsed = z
    .object({
      pacienteId: patientIdSchema,
      nota: z.string().trim().max(2000, "La nota no puede superar 2000 caracteres."),
    })
    .safeParse({
      pacienteId: formData.get("pacienteId"),
      nota: formData.get("nota"),
    });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá la nota.",
    };
  }

  await getPrismaClient().$transaction(async (tx) => {
    await tx.perfilPaciente.upsert({
      where: { userId: parsed.data.pacienteId },
      update: { notaAdministrativa: parsed.data.nota || null },
      create: {
        userId: parsed.data.pacienteId,
        notaAdministrativa: parsed.data.nota || null,
      },
    });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "NOTA_ADMINISTRATIVA_ACTUALIZADA",
        detalle: { pacienteId: parsed.data.pacienteId },
      },
    });
  });

  revalidatePath("/admin/pacientes");
  return { status: "success", message: "Nota administrativa guardada." };
}

const dateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Ingresá una fecha válida.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Ingresá una fecha válida.");

export async function createPackAction(
  _previousState: AdminMutationState,
  formData: FormData,
): Promise<AdminMutationState> {
  const actor = await requireAdminAction("packs.manage");
  const parsed = z
    .object({
      pacienteId: patientIdSchema,
      area: z.enum(["KINESIOLOGIA", "PILATES"]),
      clasesTotales: z.coerce.number().int().positive().max(2147483647),
      clasesPorSemana: z.coerce.number().int().positive().max(2147483647),
      fechaPago: dateKeySchema,
      formaPago: z.string().trim().min(2, "Indicá la forma de pago.").max(40),
    })
    .safeParse({
      pacienteId: formData.get("pacienteId"),
      area: formData.get("area"),
      clasesTotales: formData.get("clasesTotales"),
      clasesPorSemana: formData.get("clasesPorSemana"),
      fechaPago: formData.get("fechaPago"),
      formaPago: formData.get("formaPago"),
    });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá los datos del pack.",
    };
  }
  if (parsed.data.clasesPorSemana > parsed.data.clasesTotales) {
    return {
      status: "error",
      message: "Las clases por semana no pueden superar las clases del pack.",
    };
  }

  const expiry = addDays(parsed.data.fechaPago, 30);
  const prisma = getPrismaClient();
  const created = await prisma.$transaction(async (tx) => {
    const patient = await tx.user.findUnique({
      where: { id: parsed.data.pacienteId },
      select: { id: true, rol: true, activo: true },
    });
    if (!patient || patient.rol !== "PACIENTE" || !patient.activo) {
      return false;
    }

    await tx.pack.create({
      data: {
        userId: patient.id,
        area: parsed.data.area,
        clasesTotales: parsed.data.clasesTotales,
        clasesPorSemana: parsed.data.clasesPorSemana,
        fechaCompra: localDateTimeToInstant(
          parsed.data.fechaPago,
          "00:00",
          "America/Argentina/Buenos_Aires",
        ),
        fechaVencimiento: new Date(`${expiry}T00:00:00.000Z`),
        formaPago: parsed.data.formaPago,
        creadoPorId: actor.id,
      },
    });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "PACK_CREADO",
        detalle: {
          pacienteId: patient.id,
          area: parsed.data.area,
          clasesTotales: parsed.data.clasesTotales,
          clasesPorSemana: parsed.data.clasesPorSemana,
          vence: expiry,
          formaPago: parsed.data.formaPago,
        },
      },
    });
    return true;
  });
  if (!created) {
    return {
      status: "error",
      message: "No encontramos un paciente activo para este pack.",
    };
  }

  revalidatePath("/admin/packs");
  revalidatePath("/admin/pacientes");
  revalidatePath("/perfil");
  return {
    status: "success",
    message: `Pack agregado. Vence el ${new Date(`${expiry}T12:00:00.000Z`).toLocaleDateString(
      "es-AR",
      { timeZone: "UTC" },
    )}.`,
  };
}

const assistedReservationSchema = z.object({
  pacienteId: patientIdSchema,
  categoriaId: z.string().uuid("Elegí una categoría válida."),
  inicio: z.string().datetime("Elegí un horario válido."),
});

export async function createReservationForPatientAction(
  _previousState: AdminMutationState,
  formData: FormData,
): Promise<AdminMutationState> {
  const actor = await requireAdminAction("calendar.manage");
  const parsed = assistedReservationSchema.safeParse({
    pacienteId: formData.get("pacienteId"),
    categoriaId: formData.get("categoriaId"),
    inicio: formData.get("inicio"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá los datos del turno.",
    };
  }

  try {
    await reservarComoPersonal(
      { id: parsed.data.pacienteId },
      { id: parsed.data.categoriaId },
      new Date(parsed.data.inicio),
      { userId: actor.id },
    );
    revalidatePath("/admin/calendarios");
    revalidatePath("/admin/pacientes");
    revalidatePath("/admin/packs");
    revalidatePath("/admin/asistencia");
    return {
      status: "success",
      message: "Turno reservado. Se verificaron el pack y los cupos.",
    };
  } catch (error) {
    if (error instanceof BookingRuleError) {
      revalidatePath("/admin/calendarios");
      return { status: "error", message: error.message };
    }
    throw error;
  }
}

export async function markReservationAttendanceAction(
  _previousState: AdminMutationState,
  formData: FormData,
): Promise<AdminMutationState> {
  const actor = await requireAdminAction("attendance.manage");
  const parsed = z
    .object({
      reservaId: reservationIdSchema,
      estado: z.enum(["ASISTIO", "AUSENTE"]),
    })
    .safeParse({
      reservaId: formData.get("reservaId"),
      estado: formData.get("estado"),
    });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá la asistencia.",
    };
  }

  try {
    await marcarAsistencia(
      { id: parsed.data.reservaId },
      parsed.data.estado,
      { userId: actor.id },
    );
    revalidatePath("/admin/calendarios");
    revalidatePath("/admin/asistencia");
    revalidatePath("/admin/pacientes");
    return {
      status: "success",
      message:
        parsed.data.estado === "ASISTIO"
          ? "Asistencia marcada."
          : "Falta marcada.",
    };
  } catch (error) {
    if (error instanceof BookingRuleError) {
      return { status: "error", message: error.message };
    }
    throw error;
  }
}

export async function cancelReservationFromCalendarAction(
  _previousState: AdminMutationState,
  formData: FormData,
): Promise<AdminMutationState> {
  const actor = await requireAdminAction("calendar.manage");
  const parsed = reservationIdSchema.safeParse(formData.get("reservaId"));
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá el turno.",
    };
  }

  try {
    await cancelar(
      { id: parsed.data },
      { userId: actor.id, tipo: "PERSONAL" },
    );
    revalidatePath("/admin/calendarios");
    revalidatePath("/admin/pacientes");
    revalidatePath("/admin/packs");
    revalidatePath("/admin/asistencia");
    return {
      status: "success",
      message: "Turno cancelado. Según las reglas del centro, la clase se consume.",
    };
  } catch (error) {
    if (error instanceof BookingRuleError) {
      return { status: "error", message: error.message };
    }
    throw error;
  }
}

export async function rescheduleReservationAction(
  _previousState: AdminMutationState,
  formData: FormData,
): Promise<AdminMutationState> {
  const actor = await requireAdminAction("calendar.manage");
  const parsed = z
    .object({
      reservaId: reservationIdSchema,
      inicio: z.string().datetime("Elegí un horario válido."),
      returnTo: z.string(),
    })
    .safeParse({
      reservaId: formData.get("reservaId"),
      inicio: formData.get("inicio"),
      returnTo: formData.get("returnTo"),
    });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá el nuevo horario.",
    };
  }

  try {
    await reprogramar(
      { id: parsed.data.reservaId },
      new Date(parsed.data.inicio),
      { userId: actor.id },
    );
    revalidatePath("/admin/calendarios");
    revalidatePath("/admin/pacientes");
    const safeReturnTo = safeInternalRedirect(
      parsed.data.returnTo,
      "/admin/calendarios",
    );
    const returnUrl = new URL(
      safeReturnTo,
      "https://mf-kinesiologia.local",
    );
    if (returnUrl.pathname !== "/admin/calendarios") {
      returnUrl.pathname = "/admin/calendarios";
      returnUrl.search = "";
    }
    returnUrl.searchParams.set("resultado", "reprogramado");
    redirect(`${returnUrl.pathname}${returnUrl.search}`);
  } catch (error) {
    if (error instanceof BookingRuleError) {
      return { status: "error", message: error.message };
    }
    throw error;
  }
}

const staffFormSchema = z.object({
  email: z.string().trim().email("Ingresá un correo válido.").transform((value) =>
    value.toLowerCase(),
  ),
  rol: z.enum(["SECRETARIA", "DUENO"]),
  activo: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export async function saveStaffAuthorization(formData: FormData) {
  const parsed = staffFormSchema.safeParse({
    email: formData.get("email"),
    rol: formData.get("rol"),
    activo: formData.get("activo"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Revisá los datos.");
  }

  const actor = await requireAdminAction("staff.manage");
  const prisma = getPrismaClient();

  await prisma.$transaction(async (tx) => {
    // Serialize staff edits so concurrent changes cannot remove the last owner.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(84720129)`;

    const [actorUser, actorAuthorization] = await Promise.all([
      tx.user.findUnique({
        where: { id: actor.id },
        select: { activo: true },
      }),
      tx.personalAutorizado.findUnique({
        where: { email: actor.email },
        select: { activo: true, rol: true },
      }),
    ]);

    if (!actorUser?.activo || !actorAuthorization?.activo) {
      throw new AdminAuthorizationError();
    }
    assertAdminAction(actorAuthorization.rol, "staff.manage");

    const currentTarget = await tx.personalAutorizado.findUnique({
      where: { email: parsed.data.email },
      select: { activo: true, rol: true },
    });
    const removesLastOwner =
      currentTarget?.activo &&
      currentTarget.rol === RolPersonal.DUENO &&
      (!parsed.data.activo || parsed.data.rol !== RolPersonal.DUENO);

    if (removesLastOwner) {
      const otherActiveOwners = await tx.personalAutorizado.count({
        where: {
          activo: true,
          rol: RolPersonal.DUENO,
          email: { not: parsed.data.email },
        },
      });

      if (otherActiveOwners === 0) {
        throw new Error("Debe quedar al menos un dueño activo.");
      }
    }

    await tx.personalAutorizado.upsert({
      where: { email: parsed.data.email },
      update: {
        rol: parsed.data.rol,
        activo: parsed.data.activo,
      },
      create: {
        email: parsed.data.email,
        rol: parsed.data.rol,
        activo: parsed.data.activo,
      },
    });

    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "PERSONAL_AUTORIZADO_CAMBIADO",
        detalle: {
          email: parsed.data.email,
          rol: parsed.data.rol,
          activo: parsed.data.activo,
        },
      },
    });
  });

  revalidatePath("/admin", "layout");
}

const paymentNoticeSchema = z.string().uuid("El aviso no es válido.");

export type PaymentNoticeReviewState = {
  status: "idle" | "success" | "error";
  message: string;
};

export async function markPaymentNoticeReviewed(
  _previousState: PaymentNoticeReviewState,
  formData: FormData,
): Promise<PaymentNoticeReviewState> {
  const parsed = paymentNoticeSchema.safeParse(formData.get("avisoId"));
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá el aviso.",
    };
  }

  const actor = await requireAdminAction("payment-notifications.manage");
  const result = await getPrismaClient().$transaction(async (tx) => {
    const updated = await tx.avisoPago.updateMany({
      where: { id: parsed.data, estado: "PENDIENTE" },
      data: {
        estado: "ATENDIDO",
        atendidoEn: new Date(),
        atendidoPorId: actor.id,
      },
    });

    if (updated.count === 0) {
      return false;
    }

    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "AVISO_PAGO_ATENDIDO",
        detalle: { avisoId: parsed.data },
      },
    });
    return true;
  });

  revalidatePath("/perfil");
  return {
    status: result ? "success" : "error",
    message: result
      ? "Aviso marcado como revisado."
      : "Ese aviso ya no está pendiente.",
  };
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  BookingRuleError,
  DEFAULT_TIME_ZONE,
  isClassConsumed,
  localDateKey,
  type DateKey,
} from "@/lib/reservations/domain";
import { requireAdminAction } from "@/lib/admin-auth";
import { getPrismaClient } from "@/lib/prisma";
import { cerrarRango, reprogramarCierre } from "@/lib/reservations/server";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  });
const idSchema = z.string().uuid();

function finishOwnerAction(path: string, message: string): never {
  revalidatePath(path);
  redirect(`${path}?ok=${encodeURIComponent(message)}`);
}

function timeValue(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes));
}

function validTime(value: string) {
  return /^\d{2}:\d{2}$/.test(value) &&
    Number(value.slice(0, 2)) < 24 &&
    Number(value.slice(3, 5)) < 60;
}

function closureUrl(params: Record<string, string>) {
  return `/admin/feriados?${new URLSearchParams(params).toString()}`;
}

export async function closeDateRangeAction(formData: FormData): Promise<never> {
  const actor = await requireAdminAction("closures.manage");
  const parsed = z
    .object({
      desde: dateSchema,
      hasta: dateSchema,
      motivo: z.string().trim().min(1).max(240),
    })
    .safeParse({
      desde: formData.get("desde"),
      hasta: formData.get("hasta"),
      motivo: formData.get("motivo"),
    });
  if (!parsed.success || parsed.data.hasta < parsed.data.desde) {
    redirect(closureUrl({ error: "Revisá el rango y el motivo del cierre." }));
  }

  try {
    const result = await cerrarRango(
      parsed.data.desde as DateKey,
      parsed.data.hasta as DateKey,
      parsed.data.motivo,
      { userId: actor.id },
    );
    for (const path of [
      "/admin/feriados",
      "/admin/calendarios",
      "/admin/asistencia",
      "/perfil",
      "/reservar/kinesiologia",
      "/reservar/pilates",
    ]) {
      revalidatePath(path);
    }
    redirect(
      closureUrl({
        cerrado: result.cierreId,
        desde: result.desde,
        hasta: result.hasta,
      }),
    );
  } catch (error) {
    if (error instanceof BookingRuleError) {
      redirect(
        closureUrl({
          error: error.message,
          desde: parsed.data.desde,
          hasta: parsed.data.hasta,
        }),
      );
    }
    throw error;
  }
}

export async function rebookClosedReservationAction(
  formData: FormData,
): Promise<never> {
  const actor = await requireAdminAction("closures.manage");
  const parsed = z
    .object({
      cierreId: idSchema,
      reservaId: idSchema,
      inicio: z.string().datetime(),
    })
    .safeParse({
      cierreId: formData.get("cierreId"),
      reservaId: formData.get("reservaId"),
      inicio: formData.get("inicio"),
    });
  if (!parsed.success) redirect(closureUrl({ error: "Revisá el horario elegido." }));

  try {
    await reprogramarCierre(
      { id: parsed.data.reservaId },
      new Date(parsed.data.inicio),
      { userId: actor.id },
    );
    for (const path of [
      "/admin/feriados",
      "/admin/calendarios",
      "/admin/asistencia",
      "/admin/pacientes",
      "/perfil",
    ]) {
      revalidatePath(path);
    }
    redirect(
      closureUrl({ cerrado: parsed.data.cierreId, reprogramado: "1" }),
    );
  } catch (error) {
    if (error instanceof BookingRuleError) {
      redirect(
        closureUrl({
          cerrado: parsed.data.cierreId,
          error: error.message,
        }),
      );
    }
    throw error;
  }
}

const capacitySchema = z.object({
  cupoTotalBloque: z.coerce.number().int().min(1).max(500),
  camillas: z.coerce.number().int().min(0).max(50),
  cupoPilates: z.coerce.number().int().min(1).max(100),
  horasLimiteCancelacion: z.coerce.number().int().min(0).max(168),
});

export async function saveCapacityAction(formData: FormData): Promise<never> {
  const actor = await requireAdminAction("capacity.manage");
  const parsed = capacitySchema.safeParse({
    cupoTotalBloque: formData.get("cupoTotalBloque"),
    camillas: formData.get("camillas"),
    cupoPilates: formData.get("cupoPilates"),
    horasLimiteCancelacion: formData.get("horasLimiteCancelacion"),
  });
  if (!parsed.success) redirect("/admin/cupos?error=Revis%C3%A1+los+valores");

  await getPrismaClient().$transaction(async (tx) => {
    await tx.configuracion.upsert({
      where: { id: 1 },
      update: parsed.data,
      create: {
        id: 1,
        ...parsed.data,
        zonaHoraria: DEFAULT_TIME_ZONE,
      },
    });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "CUPOS_Y_CANCELACION_ACTUALIZADOS",
        detalle: parsed.data,
      },
    });
  });
  revalidatePath("/admin/calendarios");
  revalidatePath("/reservar/kinesiologia");
  revalidatePath("/reservar/pilates");
  finishOwnerAction("/admin/cupos", "Configuración de cupos guardada.");
}

export async function saveSeasonalCapacityAction(
  formData: FormData,
): Promise<never> {
  const actor = await requireAdminAction("capacity.manage");
  const parsed = z
    .object({
      desde: dateSchema,
      hasta: dateSchema,
      cupoTotalBloque: z.coerce.number().int().min(1).max(500),
    })
    .safeParse({
      desde: formData.get("desde"),
      hasta: formData.get("hasta"),
      cupoTotalBloque: formData.get("cupoTotalBloque"),
    });
  if (!parsed.success || parsed.data.hasta < parsed.data.desde) {
    redirect("/admin/cupos?error=Revis%C3%A1+el+rango+de+temporada");
  }

  const result = await getPrismaClient().$transaction(async (tx) => {
    const overlaps = await tx.cupoTemporada.findFirst({
      where: {
        desde: { lte: new Date(`${parsed.data.hasta}T00:00:00.000Z`) },
        hasta: { gte: new Date(`${parsed.data.desde}T00:00:00.000Z`) },
      },
      select: { id: true },
    });
    if (overlaps) return false;
    await tx.cupoTemporada.create({
      data: {
        desde: new Date(`${parsed.data.desde}T00:00:00.000Z`),
        hasta: new Date(`${parsed.data.hasta}T00:00:00.000Z`),
        cupoTotalBloque: parsed.data.cupoTotalBloque,
      },
    });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "CUPO_TEMPORADA_CREADO",
        detalle: parsed.data,
      },
    });
    return true;
  });
  if (!result) {
    redirect("/admin/cupos?error=El+rango+se+superpone+con+una+temporada+cargada");
  }
  revalidatePath("/admin/calendarios");
  revalidatePath("/reservar/kinesiologia");
  finishOwnerAction("/admin/cupos", "Cupo de temporada guardado.");
}

export async function deleteSeasonalCapacityAction(
  formData: FormData,
): Promise<never> {
  const actor = await requireAdminAction("capacity.manage");
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) redirect("/admin/cupos?error=Rango+no+v%C3%A1lido");

  const result = await getPrismaClient().$transaction(async (tx) => {
    const range = await tx.cupoTemporada.findUnique({ where: { id: id.data } });
    if (!range) return false;
    await tx.cupoTemporada.delete({ where: { id: range.id } });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "CUPO_TEMPORADA_ELIMINADO",
        detalle: {
          rangoId: range.id,
          desde: range.desde.toISOString().slice(0, 10),
          hasta: range.hasta.toISOString().slice(0, 10),
        },
      },
    });
    return true;
  });
  if (!result) redirect("/admin/cupos?error=No+se+encontr%C3%B3+el+rango");
  revalidatePath("/admin/calendarios");
  revalidatePath("/reservar/kinesiologia");
  finishOwnerAction("/admin/cupos", "Rango de temporada eliminado.");
}

export async function saveOpeningTimeAction(
  formData: FormData,
): Promise<never> {
  const actor = await requireAdminAction("schedules.manage");
  const parsed = z
    .string()
    .refine((value) => value === "" || validTime(value))
    .safeParse(formData.get("horaAperturaSemana"));
  if (!parsed.success) redirect("/admin/horarios?error=Hora+no+v%C3%A1lida");

  const openingTime = parsed.data ? timeValue(parsed.data) : null;
  await getPrismaClient().$transaction(async (tx) => {
    await tx.configuracion.upsert({
      where: { id: 1 },
      update: { horaAperturaSemana: openingTime },
      create: {
        id: 1,
        cupoTotalBloque: 10,
        camillas: 2,
        cupoPilates: 6,
        horasLimiteCancelacion: 8,
        horaAperturaSemana: openingTime,
        zonaHoraria: DEFAULT_TIME_ZONE,
      },
    });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "APERTURA_SEMANAL_ACTUALIZADA",
        detalle: { horaAperturaSemana: parsed.data || "deshabilitada" },
      },
    });
  });
  finishOwnerAction("/admin/horarios", "Hora de apertura semanal guardada.");
}

const scheduleSchema = z.object({
  id: z.union([idSchema, z.literal("")]),
  area: z.enum(["KINESIOLOGIA", "PILATES"]),
  dia: z.enum([
    "LUNES",
    "MARTES",
    "MIERCOLES",
    "JUEVES",
    "VIERNES",
    "SABADO",
  ]),
  horaInicio: z.string().refine(validTime),
  horaFin: z.string().refine(validTime),
  nivel: z.enum(["PRINCIPIANTE", "MEDIO", "AVANZADO", ""]),
});

export async function saveWeeklyScheduleAction(
  formData: FormData,
): Promise<never> {
  const actor = await requireAdminAction("schedules.manage");
  const parsed = scheduleSchema.safeParse({
    id: formData.get("id") ?? "",
    area: formData.get("area"),
    dia: formData.get("dia"),
    horaInicio: formData.get("horaInicio"),
    horaFin: formData.get("horaFin"),
    nivel: formData.get("nivel") ?? "",
  });
  if (
    !parsed.success ||
    parsed.data.horaInicio >= parsed.data.horaFin ||
    (parsed.data.area === "PILATES" && !parsed.data.nivel) ||
    (parsed.data.area === "KINESIOLOGIA" && parsed.data.nivel)
  ) {
    redirect("/admin/horarios?error=Revis%C3%A1+los+datos+del+horario");
  }

  const { id, ...values } = parsed.data;
  const data = {
    area: values.area,
    dia: values.dia,
    horaInicio: timeValue(values.horaInicio),
    horaFin: timeValue(values.horaFin),
    nivel: values.area === "PILATES" ? values.nivel || null : null,
  };
  const result = await getPrismaClient().$transaction(async (tx) => {
    const overlap = await tx.horarioSemanal.findFirst({
      where: {
        area: data.area,
        dia: data.dia,
        nivel: data.nivel,
        id: id ? { not: id } : undefined,
        horaInicio: { lt: data.horaFin },
        horaFin: { gt: data.horaInicio },
      },
      select: { id: true },
    });
    if (overlap) return false;
    const schedule = id
      ? await tx.horarioSemanal.update({ where: { id }, data })
      : await tx.horarioSemanal.create({ data });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: id ? "HORARIO_SEMANAL_EDITADO" : "HORARIO_SEMANAL_CREADO",
        detalle: {
          horarioId: schedule.id,
          ...values,
        },
      },
    });
    return true;
  });
  if (!result) redirect("/admin/horarios?error=Ese+horario+se+superpone+con+otro");
  revalidatePath("/admin/calendarios");
  revalidatePath("/reservar/kinesiologia");
  revalidatePath("/reservar/pilates");
  finishOwnerAction("/admin/horarios", "Horario semanal guardado.");
}

export async function deleteWeeklyScheduleAction(
  formData: FormData,
): Promise<never> {
  const actor = await requireAdminAction("schedules.manage");
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) redirect("/admin/horarios?error=Horario+no+v%C3%A1lido");
  const result = await getPrismaClient().$transaction(async (tx) => {
    const schedule = await tx.horarioSemanal.findUnique({
      where: { id: id.data },
    });
    if (!schedule) return false;
    await tx.horarioSemanal.delete({ where: { id: schedule.id } });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "HORARIO_SEMANAL_ELIMINADO",
        detalle: {
          horarioId: schedule.id,
          area: schedule.area,
          dia: schedule.dia,
        },
      },
    });
    return true;
  });
  if (!result) redirect("/admin/horarios?error=No+se+encontr%C3%B3+el+horario");
  revalidatePath("/admin/calendarios");
  revalidatePath("/reservar/kinesiologia");
  revalidatePath("/reservar/pilates");
  finishOwnerAction("/admin/horarios", "Horario eliminado.");
}

export async function saveCategoryAction(formData: FormData): Promise<never> {
  const actor = await requireAdminAction("categories.manage");
  const parsed = z
    .object({
      id: idSchema,
      usaCamilla: z.enum(["true", "false"]),
      duracionMinutos: z.enum(["30", "60"]),
    })
    .safeParse({
      id: formData.get("id"),
      usaCamilla: formData.get("usaCamilla"),
      duracionMinutos: formData.get("duracionMinutos"),
    });
  if (!parsed.success) redirect("/admin/categorias?error=Revis%C3%A1+la+categor%C3%ADa");

  const data = {
    usaCamilla: parsed.data.usaCamilla === "true",
    duracionBloques: Number(parsed.data.duracionMinutos) / 30,
  };
  await getPrismaClient().$transaction(async (tx) => {
    const category = await tx.categoria.update({
      where: { id: parsed.data.id },
      data,
      select: { nombre: true, area: true },
    });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "CATEGORIA_ACTUALIZADA",
        detalle: {
          categoriaId: parsed.data.id,
          nombre: category.nombre,
          area: category.area,
          usaCamilla: data.usaCamilla,
          duracionMinutos: parsed.data.duracionMinutos,
        },
      },
    });
  });
  revalidatePath("/admin/calendarios");
  revalidatePath("/reservar/kinesiologia");
  revalidatePath("/reservar/pilates");
  finishOwnerAction("/admin/categorias", "Categoría actualizada.");
}

export async function savePlanAction(formData: FormData): Promise<never> {
  const actor = await requireAdminAction("plans.manage");
  const parsed = z
    .object({
      id: z.union([idSchema, z.literal("")]),
      nombre: z.string().trim().min(2).max(120),
      area: z.enum(["KINESIOLOGIA", "PILATES"]),
      clasesTotales: z.coerce.number().int().min(1).max(500),
      clasesPorSemana: z.coerce.number().int().min(1).max(100),
    })
    .safeParse({
      id: formData.get("id") ?? "",
      nombre: formData.get("nombre"),
      area: formData.get("area"),
      clasesTotales: formData.get("clasesTotales"),
      clasesPorSemana: formData.get("clasesPorSemana"),
    });
  if (
    !parsed.success ||
    parsed.data.clasesPorSemana > parsed.data.clasesTotales
  ) {
    redirect("/admin/planes?error=Revis%C3%A1+los+datos+del+plan");
  }

  const { id, ...data } = parsed.data;
  await getPrismaClient().$transaction(async (tx) => {
    const plan = id
      ? await tx.planPack.update({ where: { id }, data })
      : await tx.planPack.create({ data });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: id ? "PLAN_PACK_EDITADO" : "PLAN_PACK_CREADO",
        detalle: {
          planId: plan.id,
          nombre: plan.nombre,
          area: plan.area,
          clasesPorMes: plan.clasesTotales,
          clasesPorSemana: plan.clasesPorSemana,
        },
      },
    });
  });
  revalidatePath("/admin/packs");
  finishOwnerAction("/admin/planes", "Plan guardado.");
}

export async function reactivateExpiredPackAction(
  formData: FormData,
): Promise<never> {
  const actor = await requireAdminAction("packs.reactivate");
  const parsed = z
    .object({
      packId: idSchema,
      nuevoVencimiento: dateSchema,
      motivo: z.string().trim().min(5, "Explicá el motivo.").max(500),
    })
    .safeParse({
      packId: formData.get("packId"),
      nuevoVencimiento: formData.get("nuevoVencimiento"),
      motivo: formData.get("motivo"),
    });
  if (!parsed.success) {
    redirect(
      `/admin/packs-vencidos?error=${encodeURIComponent(
        parsed.error.issues[0]?.message ?? "Revisá los datos.",
      )}`,
    );
  }

  const today = localDateKey(new Date(), DEFAULT_TIME_ZONE);
  const updated = await getPrismaClient().$transaction(async (tx) => {
    const pack = await tx.pack.findUnique({
      where: { id: parsed.data.packId },
      include: { reservas: { select: { estado: true } } },
    });
    if (
      !pack ||
      pack.fechaVencimiento.toISOString().slice(0, 10) >= today ||
      parsed.data.nuevoVencimiento <= today
    ) {
      return "invalid" as const;
    }
    const used = pack.reservas.filter((reservation) =>
      isClassConsumed(reservation.estado),
    ).length;
    const remaining = Math.max(0, pack.clasesTotales - used);
    if (remaining === 0) return "empty" as const;
    await tx.pack.update({
      where: { id: pack.id },
      data: {
        fechaVencimiento: new Date(`${parsed.data.nuevoVencimiento}T00:00:00.000Z`),
      },
    });
    await tx.logAuditoria.create({
      data: {
        quienId: actor.id,
        que: "PACK_VENCIDO_REACTIVADO",
        detalle: {
          packId: pack.id,
          nuevoVencimiento: parsed.data.nuevoVencimiento,
          clasesRestantes: remaining,
          motivo: parsed.data.motivo,
        },
      },
    });
    return "updated" as const;
  });

  revalidatePath("/admin/packs-vencidos");
  revalidatePath("/admin/pacientes");
  revalidatePath("/admin/packs");
  revalidatePath("/perfil");
  if (updated === "invalid") {
    redirect(
      `/admin/packs-vencidos?error=${encodeURIComponent(
        "El pack ya no está vencido o la nueva fecha no es futura.",
      )}`,
    );
  }
  if (updated === "empty") {
    redirect(
      `/admin/packs-vencidos?error=${encodeURIComponent(
        "El saldo vencido ya se agotó y no se puede recuperar.",
      )}`,
    );
  }
  finishOwnerAction(
    "/admin/packs-vencidos",
    "Pack reactivado; se conservaron solo las clases restantes.",
  );
}

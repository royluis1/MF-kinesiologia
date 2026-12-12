import "server-only";
import {
  Prisma,
  type Area,
  type EstadoReserva,
} from "@/generated/prisma/client";
import { getPrismaClient } from "@/lib/prisma";
import {
  addDays,
  localDateTimeToInstant,
  type ActivityClosure,
  type BookingArea,
  type BookingCategory,
  type BookingContext,
  type BookingDay,
  type BookingPack,
  type BookingReservation,
  type BookingUser,
  type DateKey,
  type ReservationState,
} from "./domain";
import type {
  ActorAuthorization,
  BookingRepository,
  ReservationCreateInput,
  BookingTransaction,
} from "./service";

type ContextRequest = {
  usuarioId: string;
  area: BookingArea | null;
  semanaInicio: DateKey;
  ahora: Date;
};

function dateOnly(value: Date): DateKey {
  return value.toISOString().slice(0, 10);
}

function timeOnly(value: Date): string {
  return `${String(value.getUTCHours()).padStart(2, "0")}:${String(
    value.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

function mapReservation(
  row: {
    id: string;
    userId: string;
    packId: string;
    area: Area;
    categoriaId: string;
    fechaHoraInicio: Date;
    bloques: number;
    nivelPilates: BookingUser["nivelPilates"];
    estado: EstadoReserva;
    categoria: { usaCamilla: boolean | null };
    usuario: {
      perfilPaciente: { nivelPilates: BookingUser["nivelPilates"] } | null;
    };
  },
): BookingReservation {
  return {
    id: row.id,
    userId: row.userId,
    packId: row.packId,
    area: row.area,
    categoriaId: row.categoriaId,
    fechaHoraInicio: row.fechaHoraInicio,
    bloques: row.bloques,
    estado: row.estado as ReservationState,
    usaCamilla: row.categoria.usaCamilla,
    nivelPilates:
      row.area === "PILATES"
        ? row.nivelPilates ?? row.usuario.perfilPaciente?.nivelPilates ?? null
        : null,
  };
}

async function loadContext(
  tx: Prisma.TransactionClient,
  request: ContextRequest,
): Promise<BookingContext> {
  const configRow = await tx.configuracion.findUnique({
    where: { id: 1 },
    include: { cuposTemporada: true },
  });
  if (!configRow) {
    throw new Error("Falta cargar la configuración de reservas.");
  }

  const weekStart = request.semanaInicio;
  const weekEnd = addDays(weekStart, 7);
  const zone = configRow.zonaHoraria;
  const startInstant = localDateTimeToInstant(weekStart, "00:00", zone);
  const endInstant = localDateTimeToInstant(weekEnd, "00:00", zone);
  const weekEndDate = addDays(weekStart, 6);

  const [user, categories, schedules, closures, packs, userReservations, weekReservations] =
    await Promise.all([
      tx.user.findUnique({
        where: { id: request.usuarioId },
        select: {
          id: true,
          rol: true,
          activo: true,
          perfilPaciente: { select: { nivelPilates: true } },
        },
      }),
      tx.categoria.findMany({
        where: {
          activa: true,
          area: request.area ? (request.area as Area) : undefined,
        },
      }),
      tx.horarioSemanal.findMany({
        where: {
          area: request.area ? (request.area as Area) : undefined,
        },
      }),
      tx.diaSinActividad.findMany({
        where: {
          fechaDesde: { lte: new Date(`${weekEndDate}T00:00:00.000Z`) },
          OR: [
            {
              fechaHasta: null,
              fechaDesde: {
                gte: new Date(`${weekStart}T00:00:00.000Z`),
              },
            },
            { fechaHasta: { gte: new Date(`${weekStart}T00:00:00.000Z`) } },
          ],
        },
        include: { franjas: true },
      }),
      tx.pack.findMany({ where: { userId: request.usuarioId } }),
      tx.reserva.findMany({
        where: { userId: request.usuarioId },
        include: {
          categoria: { select: { usaCamilla: true } },
          usuario: {
            select: {
              perfilPaciente: { select: { nivelPilates: true } },
            },
          },
        },
      }),
      tx.reserva.findMany({
        where: {
          fechaHoraInicio: { gte: startInstant, lt: endInstant },
          estado: "RESERVADA",
          area: request.area ? (request.area as Area) : undefined,
        },
        include: {
          categoria: { select: { usaCamilla: true } },
          usuario: {
            select: {
              perfilPaciente: { select: { nivelPilates: true } },
            },
          },
        },
      }),
    ]);

  if (!user) {
    throw new Error("No encontramos el usuario para la operación de reservas.");
  }

  const bookingUser: BookingUser = {
    id: user.id,
    rol: user.rol,
    activo: user.activo,
    nivelPilates: user.perfilPaciente?.nivelPilates ?? null,
  };
  const bookingCategories: BookingCategory[] = categories.map((category) => ({
    id: category.id,
    nombre: category.nombre,
    area: category.area,
    usaCamilla: category.usaCamilla,
    duracionBloques: category.duracionBloques,
    activa: category.activa,
  }));
  const bookingPacks: BookingPack[] = packs.map((pack) => ({
    id: pack.id,
    userId: pack.userId,
    area: pack.area,
    clasesTotales: pack.clasesTotales,
    clasesPorSemana: pack.clasesPorSemana,
    fechaCompra: pack.fechaCompra,
    fechaVencimiento: dateOnly(pack.fechaVencimiento),
  }));
  const mappedClosures: ActivityClosure[] = closures.map((closure) => ({
    fechaDesde: dateOnly(closure.fechaDesde),
    fechaHasta: closure.fechaHasta ? dateOnly(closure.fechaHasta) : null,
    motivo: closure.motivo,
    franjas: closure.franjas.map((period) => ({
      area: period.area,
      categoriaId: period.categoriaId,
      horaInicio: timeOnly(period.horaInicio),
      horaFin: timeOnly(period.horaFin),
    })),
  }));

  return {
    usuario: bookingUser,
    configuracion: {
      zonaHoraria: zone,
      cupoTotalBloque: configRow.cupoTotalBloque,
      camillas: configRow.camillas,
      cupoPilates: configRow.cupoPilates,
      horasLimiteCancelacion: configRow.horasLimiteCancelacion,
      horaAperturaSemana: configRow.horaAperturaSemana
        ? timeOnly(configRow.horaAperturaSemana)
        : null,
      cuposTemporada: configRow.cuposTemporada.map((range) => ({
        desde: dateOnly(range.desde),
        hasta: dateOnly(range.hasta),
        cupoTotalBloque: range.cupoTotalBloque,
      })),
    },
    categorias: bookingCategories,
    horarios: schedules.map((schedule) => ({
      area: schedule.area,
      dia: schedule.dia as BookingDay,
      horaInicio: timeOnly(schedule.horaInicio),
      horaFin: timeOnly(schedule.horaFin),
      nivel: schedule.nivel,
    })),
    cierres: mappedClosures,
    packs: bookingPacks,
    reservasUsuario: userReservations.map(mapReservation),
    reservasSemana: weekReservations.map(mapReservation),
    ahora: request.ahora,
  };
}

class PrismaBookingTransaction implements BookingTransaction {
  constructor(private readonly tx: Prisma.TransactionClient) {}

  async lockResources(keys: string[]) {
    for (const key of keys) {
      await this.tx.$queryRaw`
        WITH lock_result AS MATERIALIZED (
          SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))
        )
        SELECT 1 AS locked FROM lock_result
      `;
    }
  }

  loadContext(request: ContextRequest) {
    return loadContext(this.tx, request);
  }

  async findReservation(id: string) {
    const row = await this.tx.reserva.findUnique({
      where: { id },
      include: {
        categoria: { select: { usaCamilla: true } },
        usuario: {
          select: { perfilPaciente: { select: { nivelPilates: true } } },
        },
      },
    });
    return row ? mapReservation(row) : null;
  }

  async createReservation(input: ReservationCreateInput) {
    const row = await this.tx.reserva.create({
      data: {
        userId: input.userId,
        packId: input.packId,
        area: input.area,
        categoriaId: input.categoriaId,
        fechaHoraInicio: input.fechaHoraInicio,
        bloques: input.bloques,
        nivelPilates: input.nivelPilates,
        creadaPorId: input.creadaPorId,
      },
      include: {
        categoria: { select: { usaCamilla: true } },
        usuario: {
          select: { perfilPaciente: { select: { nivelPilates: true } } },
        },
      },
    });
    return mapReservation(row);
  }

  async updateReservation(
    id: string,
    input: Pick<
      ReservationCreateInput,
      "fechaHoraInicio" | "bloques" | "nivelPilates"
    >,
  ) {
    const row = await this.tx.reserva.update({
      where: { id },
      data: {
        fechaHoraInicio: input.fechaHoraInicio,
        bloques: input.bloques,
        nivelPilates: input.nivelPilates,
      },
      include: {
        categoria: { select: { usaCamilla: true } },
        usuario: {
          select: { perfilPaciente: { select: { nivelPilates: true } } },
        },
      },
    });
    return mapReservation(row);
  }

  async setReservationState(id: string, state: ReservationState) {
    await this.tx.reserva.update({
      where: { id },
      data: { estado: state },
    });
  }

  async cancelReservationsForCenter(ids: string[]) {
    if (ids.length === 0) {
      return;
    }
    await this.tx.reserva.updateMany({
      where: { id: { in: ids }, estado: "RESERVADA" },
      data: { estado: "CANCELADA_CENTRO" },
    });
  }

  async createDayClosure(date: DateKey, reason: string) {
    const civilDate = new Date(`${date}T00:00:00.000Z`);
    await this.tx.diaSinActividad.create({
      data: {
        fechaDesde: civilDate,
        fechaHasta: civilDate,
        motivo: reason,
      },
    });
  }

  async findActiveReservationsInRange(start: Date, endExclusive: Date) {
    const rows = await this.tx.reserva.findMany({
      where: {
        fechaHoraInicio: { gte: start, lt: endExclusive },
        estado: "RESERVADA",
      },
      include: {
        categoria: { select: { usaCamilla: true } },
        usuario: {
          select: { perfilPaciente: { select: { nivelPilates: true } } },
        },
      },
    });
    return rows.map(mapReservation);
  }

  async hasClosureOverlap(from: DateKey, through: DateKey) {
    const fromDate = new Date(`${from}T00:00:00.000Z`);
    const throughDate = new Date(`${through}T00:00:00.000Z`);
    const closure = await this.tx.diaSinActividad.findFirst({
      where: {
        fechaDesde: { lte: throughDate },
        OR: [
          { fechaHasta: null, fechaDesde: { gte: fromDate } },
          { fechaHasta: { gte: fromDate } },
        ],
      },
      select: { id: true },
    });
    return Boolean(closure);
  }

  async createDateRangeClosure(
    from: DateKey,
    through: DateKey,
    reason: string,
  ) {
    const closure = await this.tx.diaSinActividad.create({
      data: {
        fechaDesde: new Date(`${from}T00:00:00.000Z`),
        fechaHasta: new Date(`${through}T00:00:00.000Z`),
        motivo: reason,
      },
      select: { id: true },
    });
    return closure.id;
  }

  async linkClosureReservations(closureId: string, reservationIds: string[]) {
    if (!reservationIds.length) return;
    await this.tx.reservaCierre.createMany({
      data: reservationIds.map((reservaId) => ({
        diaSinActividadId: closureId,
        reservaId,
      })),
    });
  }

  async hasPendingClosureReservation(reservationId: string) {
    const link = await this.tx.reservaCierre.findFirst({
      where: { reservaId: reservationId, reprogramadaEn: null },
      select: { id: true },
    });
    return Boolean(link);
  }

  async markClosureReservationRebooked(reservationId: string) {
    await this.tx.reservaCierre.updateMany({
      where: { reservaId: reservationId, reprogramadaEn: null },
      data: { reprogramadaEn: new Date() },
    });
  }

  async writeAudit(
    actorId: string,
    action: string,
    detail: Record<string, string | number | boolean>,
  ) {
    await this.tx.logAuditoria.create({
      data: {
        quienId: actorId,
        que: action,
        detalle: detail as Prisma.InputJsonObject,
      },
    });
  }

  async getActorAuthorization(actorId: string): Promise<ActorAuthorization | null> {
    const user = await this.tx.user.findUnique({
      where: { id: actorId },
      select: { activo: true, rol: true, email: true },
    });
    if (!user) {
      return null;
    }

    if (user.rol === "PACIENTE") {
      return {
        activo: user.activo,
        rol: user.rol,
        rolPersonal: null,
      };
    }

    if (!user.email) {
      return {
        activo: false,
        rol: user.rol,
        rolPersonal: null,
      };
    }

    const staff = await this.tx.personalAutorizado.findUnique({
      where: { email: user.email.toLowerCase() },
      select: { activo: true, rol: true },
    });
    return {
      activo: user.activo && Boolean(staff?.activo),
      rol: user.rol,
      rolPersonal: staff?.activo ? staff.rol : null,
    };
  }
}

export const prismaBookingRepository: BookingRepository = {
  async loadContext(request) {
    return getPrismaClient().$transaction((tx) => loadContext(tx, request));
  },
  transaction(work) {
    return getPrismaClient().$transaction((tx) =>
      work(new PrismaBookingTransaction(tx)),
    );
  },
};


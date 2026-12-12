import { describe, expect, it } from "vitest";
import {
  localDateTimeToInstant,
  type BookingContext,
  type BookingPack,
  type BookingReservation,
  type BookingUser,
} from "./domain";
import {
  createReservationService,
  type ActorAuthorization,
  type BookingRepository,
  type BookingTransaction,
} from "./service";

const timezone = "America/Argentina/Buenos_Aires";
const now = new Date("2026-12-12T16:00:00.000Z");
const category = {
  id: "kin-cat",
  nombre: "Kinesiología",
  area: "KINESIOLOGIA" as const,
  usaCamilla: false,
  duracionBloques: 1,
  activa: true,
};
const patient: BookingUser = {
  id: "patient-1",
  rol: "PACIENTE",
  activo: true,
  nivelPilates: null,
};
const owner: BookingUser = {
  id: "owner-1",
  rol: "DUENO",
  activo: true,
  nivelPilates: null,
};
const secretary: BookingUser = {
  id: "secretary-1",
  rol: "SECRETARIA",
  activo: true,
  nivelPilates: null,
};

function makePack(userId: string): BookingPack {
  return {
    id: `pack-${userId}`,
    userId,
    area: "KINESIOLOGIA",
    clasesTotales: 10,
    clasesPorSemana: 2,
    fechaCompra: new Date("2026-12-01T12:00:00.000Z"),
    fechaVencimiento: "2026-12-31",
  };
}

function makeContext(): BookingContext {
  return {
    usuario: patient,
    configuracion: {
      zonaHoraria: timezone,
      cupoTotalBloque: 1,
      camillas: 2,
      cupoPilates: 6,
      horasLimiteCancelacion: 8,
      horaAperturaSemana: "12:00",
      cuposTemporada: [],
    },
    categorias: [category],
    horarios: [
      {
        area: "KINESIOLOGIA",
        dia: "LUNES",
        horaInicio: "09:00",
        horaFin: "12:00",
        nivel: null,
      },
      {
        area: "KINESIOLOGIA",
        dia: "MARTES",
        horaInicio: "09:00",
        horaFin: "12:00",
        nivel: null,
      },
    ],
    cierres: [],
    packs: [makePack(patient.id)],
    reservasUsuario: [],
    reservasSemana: [],
    ahora: now,
  };
}

function makeReservation(
  userId: string,
  id: string,
  fechaHoraInicio = localDateTimeToInstant(
    "2026-12-14",
    "09:00",
    timezone,
  ),
  overrides: Partial<BookingReservation> = {},
): BookingReservation {
  return {
    id,
    userId,
    packId: `pack-${userId}`,
    area: "KINESIOLOGIA",
    categoriaId: category.id,
    fechaHoraInicio,
    bloques: 1,
    estado: "RESERVADA",
    usaCamilla: false,
    nivelPilates: null,
    ...overrides,
  };
}

class MemoryBookingRepository implements BookingRepository {
  readonly users = new Map<string, BookingUser>([
    [patient.id, patient],
    [owner.id, owner],
    [secretary.id, secretary],
  ]);
  readonly packs = new Map<string, BookingPack>([
    [makePack(patient.id).id, makePack(patient.id)],
  ]);
  readonly reservations: BookingReservation[] = [];
  readonly authorizations = new Map<string, ActorAuthorization>([
    [
      patient.id,
      { activo: true, rol: "PACIENTE", rolPersonal: null },
    ],
    [owner.id, { activo: true, rol: "DUENO", rolPersonal: "DUENO" }],
    [
      secretary.id,
      { activo: true, rol: "SECRETARIA", rolPersonal: "SECRETARIA" },
    ],
  ]);
  readonly audit: { actorId: string; action: string }[] = [];
  readonly locks: string[][] = [];
  readonly pendingClosureReservations = new Set<string>();
  private readonly lockTails = new Map<string, Promise<void>>();
  private nextId = 1;
  private nextClosureId = 1;
  private context = makeContext();

  get cierres() {
    return this.context.cierres;
  }

  addPatient(user: BookingUser) {
    this.users.set(user.id, user);
    this.packs.set(makePack(user.id).id, makePack(user.id));
    this.authorizations.set(user.id, {
      activo: user.activo,
      rol: user.rol,
      rolPersonal: null,
    });
  }

  addReservation(reservation: BookingReservation) {
    this.reservations.push(reservation);
  }

  private async acquireLock(key: string) {
    const previous = this.lockTails.get(key) ?? Promise.resolve();
    let unlock = () => {};
    const tail = new Promise<void>((resolve) => {
      unlock = resolve;
    });
    this.lockTails.set(key, tail);
    await previous;

    return () => {
      unlock();
      if (this.lockTails.get(key) === tail) {
        this.lockTails.delete(key);
      }
    };
  }

  private load(request: Parameters<BookingRepository["loadContext"]>[0]) {
    const user = this.users.get(request.usuarioId);
    if (!user) {
      throw new Error(`Unknown test user ${request.usuarioId}`);
    }

    const endOfWeek = new Date(`${request.semanaInicio}T00:00:00.000Z`);
    endOfWeek.setUTCDate(endOfWeek.getUTCDate() + 7);
    const userReservations = this.reservations.filter(
      (reservation) => reservation.userId === request.usuarioId,
    );
    const weekReservations = this.reservations.filter((reservation) => {
      const start = reservation.fechaHoraInicio.getTime();
      return (
        reservation.estado === "RESERVADA" &&
        start >= new Date(`${request.semanaInicio}T00:00:00.000Z`).getTime() &&
        start < endOfWeek.getTime() &&
        (!request.area || reservation.area === request.area)
      );
    });

    return {
      ...this.context,
      usuario: user,
      packs: [...this.packs.values()].filter(
        (pack) => pack.userId === request.usuarioId,
      ),
      reservasUsuario: userReservations,
      reservasSemana: weekReservations,
      ahora: request.ahora,
    };
  }

  loadContext(request: Parameters<BookingRepository["loadContext"]>[0]) {
    return Promise.resolve(this.load(request));
  }

  async transaction<T>(
    work: (transaction: BookingTransaction) => Promise<T>,
  ): Promise<T> {
    const releases: (() => void)[] = [];

    const transaction: BookingTransaction = {
      lockResources: async (keys) => {
        this.locks.push(keys);
        for (const key of keys) {
          releases.push(await this.acquireLock(key));
        }
      },
      loadContext: async (request) => this.load(request),
      findReservation: async (id) =>
        this.reservations.find((reservation) => reservation.id === id) ?? null,
      createReservation: async (input) => {
        const user = this.users.get(input.userId);
        const storedCategory = this.context.categorias.find(
          (item) => item.id === input.categoriaId,
        );
        if (!user || !storedCategory) {
          throw new Error("Missing test user or category");
        }
        const created: BookingReservation = {
          ...input,
          id: `reservation-${this.nextId++}`,
          estado: "RESERVADA",
          usaCamilla: storedCategory.usaCamilla,
          nivelPilates: user.nivelPilates,
        };
        this.reservations.push(created);
        return created;
      },
      updateReservation: async (id, input) => {
        const reservation = this.reservations.find((item) => item.id === id);
        if (!reservation) {
          throw new Error("Missing test reservation");
        }
        Object.assign(reservation, input);
        return reservation;
      },
      setReservationState: async (id, state) => {
        const reservation = this.reservations.find((item) => item.id === id);
        if (!reservation) {
          throw new Error("Missing test reservation");
        }
        reservation.estado = state;
      },
      cancelReservationsForCenter: async (ids) => {
        for (const id of ids) {
          const reservation = this.reservations.find((item) => item.id === id);
          if (reservation?.estado === "RESERVADA") {
            reservation.estado = "CANCELADA_CENTRO";
          }
        }
      },
      createDayClosure: async (date, reason) => {
        this.context.cierres.push({
          fechaDesde: date,
          fechaHasta: date,
          motivo: reason,
          franjas: [],
        });
      },
      findActiveReservationsInRange: async (start, endExclusive) =>
        this.reservations.filter(
          (reservation) =>
            reservation.estado === "RESERVADA" &&
            reservation.fechaHoraInicio >= start &&
            reservation.fechaHoraInicio < endExclusive,
        ),
      hasClosureOverlap: async (from, through) =>
        this.context.cierres.some(
          (closure) =>
            closure.fechaDesde <= through &&
            (closure.fechaHasta ?? closure.fechaDesde) >= from,
        ),
      createDateRangeClosure: async (from, through, reason) => {
        this.context.cierres.push({
          fechaDesde: from,
          fechaHasta: through,
          motivo: reason,
          franjas: [],
        });
        return `closure-${this.nextClosureId++}`;
      },
      linkClosureReservations: async (_closureId, reservationIds) => {
        reservationIds.forEach((id) => this.pendingClosureReservations.add(id));
      },
      hasPendingClosureReservation: async (reservationId) =>
        this.pendingClosureReservations.has(reservationId),
      markClosureReservationRebooked: async (reservationId) => {
        this.pendingClosureReservations.delete(reservationId);
      },
      writeAudit: async (actorId, action) => {
        this.audit.push({ actorId, action });
      },
      getActorAuthorization: async (actorId) =>
        this.authorizations.get(actorId) ?? null,
    };

    try {
      return await work(transaction);
    } finally {
      for (const release of releases.reverse()) {
        release();
      }
    }
  }
}

function serviceFor(repository: MemoryBookingRepository) {
  return createReservationService(repository, () => now);
}

describe("operaciones transaccionales de reservas", () => {
  it("permite una sola reserva cuando dos pacientes intentan la última plaza a la vez", async () => {
    const repository = new MemoryBookingRepository();
    const secondPatient: BookingUser = {
      ...patient,
      id: "patient-2",
    };
    repository.addPatient(secondPatient);
    const service = serviceFor(repository);
    const start = localDateTimeToInstant(
      "2026-12-14",
      "09:00",
      timezone,
    );

    const results = await Promise.allSettled([
      service.reservar(patient, category, start),
      service.reservar(secondPatient, category, start),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(
      1,
    );
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(
      1,
    );
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected).toMatchObject({
      reason: { code: "FULL" },
    });
    expect(repository.reservations).toHaveLength(1);
    expect(repository.locks[0]).toEqual([
      "reservas:fecha:2026-12-14",
      "reservas:usuario:patient-1",
    ]);
  });

  it("permite al personal anotar a un paciente y registra quién creó la reserva", async () => {
    const repository = new MemoryBookingRepository();
    const start = localDateTimeToInstant(
      "2026-12-14",
      "09:00",
      timezone,
    );

    const created = await serviceFor(repository).reservarComoPersonal(
      patient,
      category,
      start,
      { userId: secretary.id },
    );

    expect(created.userId).toBe(patient.id);
    expect(repository.audit).toContainEqual({
      actorId: secretary.id,
      action: "RESERVA_CREADA_POR_PERSONAL",
    });
    expect(repository.locks[0]).toEqual([
      "reservas:fecha:2026-12-14",
      "reservas:usuario:patient-1",
    ]);
  });

  it("reprograma dentro de la semana sin consumir una segunda clase", async () => {
    const repository = new MemoryBookingRepository();
    const original = makeReservation(patient.id, "to-reschedule");
    repository.addReservation(original);

    await expect(
      serviceFor(repository).reprogramar(
        { id: original.id },
        localDateTimeToInstant("2026-12-14", "10:00", timezone),
        { userId: secretary.id },
      ),
    ).resolves.toMatchObject({
      id: original.id,
      fechaHoraInicio: localDateTimeToInstant(
        "2026-12-14",
        "10:00",
        timezone,
      ),
    });

    const balances = await serviceFor(repository).saldoPorArea(patient);
    expect(
      balances.find((balance) => balance.area === "KINESIOLOGIA"),
    ).toMatchObject({ clasesRestantes: 9, clasesUsadas: 1 });
  });

  it("no permite reprogramar fuera de la misma semana ni ocupar la última plaza", async () => {
    const repository = new MemoryBookingRepository();
    const secondPatient: BookingUser = { ...patient, id: "patient-2" };
    repository.addPatient(secondPatient);
    const original = makeReservation(patient.id, "to-reschedule");
    repository.addReservation(original);
    repository.addReservation(
      makeReservation(
        secondPatient.id,
        "occupying-slot",
        localDateTimeToInstant("2026-12-14", "09:30", timezone),
      ),
    );
    const service = serviceFor(repository);

    await expect(
      service.reprogramar(
        { id: original.id },
        localDateTimeToInstant("2026-12-21", "09:00", timezone),
        { userId: secretary.id },
      ),
    ).rejects.toMatchObject({ code: "RESCHEDULE_OUTSIDE_WEEK" });
    await expect(
      service.reprogramar(
        { id: original.id },
        localDateTimeToInstant("2026-12-14", "09:30", timezone),
        { userId: secretary.id },
      ),
    ).rejects.toMatchObject({ code: "FULL" });
  });

  it("permite al personal marcar asistencia y falta", async () => {
    const repository = new MemoryBookingRepository();
    const reservation = makeReservation(patient.id, "attendance");
    repository.addReservation(reservation);

    await expect(
      serviceFor(repository).marcarAsistencia(
        { id: reservation.id },
        "ASISTIO",
        { userId: secretary.id },
      ),
    ).resolves.toEqual({ reservaId: reservation.id, estado: "ASISTIO" });
    expect(repository.reservations[0].estado).toBe("ASISTIO");
  });

  it("devuelve la clase al cancelar con más de ocho horas y rechaza dentro de ocho horas", async () => {
    const repository = new MemoryBookingRepository();
    const service = serviceFor(repository);
    const timely = makeReservation(
      patient.id,
      "timely",
      new Date(now.getTime() + 9 * 3_600_000),
    );
    repository.addReservation(timely);

    await expect(
      service.cancelar({ id: timely.id }, { userId: patient.id, tipo: "PACIENTE" }),
    ).resolves.toMatchObject({
      estado: "CANCELADA_PACIENTE",
      claseDevuelta: true,
    });

    const late = makeReservation(
      patient.id,
      "late",
      new Date(now.getTime() + 8 * 3_600_000),
    );
    repository.addReservation(late);
    await expect(
      service.cancelar({ id: late.id }, { userId: patient.id, tipo: "PACIENTE" }),
    ).rejects.toMatchObject({ code: "CANCELLATION_TOO_LATE" });
  });

  it("no permite a un paciente cancelar el turno de otra persona", async () => {
    const repository = new MemoryBookingRepository();
    const otherPatientReservation = makeReservation(
      "patient-2",
      "someone-elses-reservation",
    );
    repository.addReservation(otherPatientReservation);

    await expect(
      serviceFor(repository).cancelar(
        { id: otherPatientReservation.id },
        { userId: patient.id, tipo: "PACIENTE" },
      ),
    ).rejects.toMatchObject({ code: "NOT_RESERVATION_OWNER" });
    expect(otherPatientReservation.estado).toBe("RESERVADA");
  });

  it("el personal pierde la clase al cancelar y la recupera si cancela el centro", async () => {
    const repository = new MemoryBookingRepository();
    const service = serviceFor(repository);
    const personalCancellation = makeReservation(patient.id, "staff-cancel");
    const centerCancellation = makeReservation(patient.id, "center-cancel");
    repository.addReservation(personalCancellation);
    repository.addReservation(centerCancellation);

    await expect(
      service.cancelar(
        { id: personalCancellation.id },
        { userId: owner.id, tipo: "PERSONAL" },
      ),
    ).resolves.toMatchObject({
      estado: "CANCELADA_PERSONAL",
      claseDevuelta: false,
    });
    await expect(
      service.cancelar(
        { id: centerCancellation.id },
        { userId: owner.id, tipo: "CENTRO" },
      ),
    ).resolves.toMatchObject({
      estado: "CANCELADA_CENTRO",
      claseDevuelta: true,
    });
  });

  it("cierra el día, devuelve las clases y entrega la lista para reprogramar", async () => {
    const repository = new MemoryBookingRepository();
    const service = serviceFor(repository);
    repository.addReservation(makeReservation(patient.id, "affected"));

    const result = await service.cerrarDia(
      "2026-12-14",
      "Feriado",
      { userId: owner.id },
    );

    expect(result).toMatchObject({
      fecha: "2026-12-14",
      motivo: "Feriado",
      afectados: [
        {
          reservaId: "affected",
          usuarioId: patient.id,
          reprogramarHasta: "2026-12-19",
        },
      ],
    });
    expect(repository.reservations[0].estado).toBe("CANCELADA_CENTRO");
    expect(repository.cierres).toHaveLength(1);
  });

  it("cierra un rango, devuelve las clases y registra todas las reservas afectadas", async () => {
    const repository = new MemoryBookingRepository();
    const monday = makeReservation(patient.id, "monday");
    const tuesday = makeReservation(
      patient.id,
      "tuesday",
      localDateTimeToInstant("2026-12-15", "09:00", timezone),
    );
    repository.addReservation(monday);
    repository.addReservation(tuesday);

    const result = await serviceFor(repository).cerrarRango(
      "2026-12-14",
      "2026-12-15",
      "Feriado puente",
      { userId: owner.id },
    );

    expect(result).toMatchObject({
      desde: "2026-12-14",
      hasta: "2026-12-15",
      motivo: "Feriado puente",
      afectados: [{ reservaId: "monday" }, { reservaId: "tuesday" }],
    });
    expect(repository.reservations.map((item) => item.estado)).toEqual([
      "CANCELADA_CENTRO",
      "CANCELADA_CENTRO",
    ]);
  });

  it("permite reprogramar después del cierre solo dentro de la misma semana", async () => {
    const repository = new MemoryBookingRepository();
    const reservation = makeReservation(patient.id, "closed-reservation");
    repository.addReservation(reservation);
    const service = serviceFor(repository);
    const closed = await service.cerrarRango(
      "2026-12-14",
      "2026-12-14",
      "Feriado",
      { userId: owner.id },
    );

    await expect(
      service.reprogramarCierre(
        { id: reservation.id },
        localDateTimeToInstant("2026-12-15", "09:00", timezone),
        { userId: owner.id },
      ),
    ).resolves.toMatchObject({
      id: reservation.id,
      fechaHoraInicio: localDateTimeToInstant(
        "2026-12-15",
        "09:00",
        timezone,
      ),
    });
    expect(closed.afectados).toHaveLength(1);
    expect(repository.reservations[0].estado).toBe("RESERVADA");
    expect(repository.pendingClosureReservations.has(reservation.id)).toBe(false);
    await expect(
      service.reprogramarCierre(
        { id: reservation.id },
        localDateTimeToInstant("2026-12-15", "10:00", timezone),
        { userId: owner.id },
      ),
    ).rejects.toMatchObject({ code: "CLOSURE_RESERVATION_NOT_PENDING" });
  });

  it("calcula el saldo por área sin contar cancelaciones reembolsadas como clases usadas", async () => {
    const repository = new MemoryBookingRepository();
    repository.addReservation(
      makeReservation(patient.id, "consumed", undefined, {
        estado: "CANCELADA_PERSONAL",
      }),
    );
    repository.addReservation(
      makeReservation(patient.id, "refunded", undefined, {
        estado: "CANCELADA_CENTRO",
      }),
    );

    const balances = await serviceFor(repository).saldoPorArea(patient);

    expect(balances).toMatchObject([
      {
        area: "KINESIOLOGIA",
        clasesRestantes: 9,
        clasesUsadas: 1,
      },
      {
        area: "PILATES",
        clasesRestantes: 0,
        clasesUsadas: 0,
      },
    ]);
  });
});

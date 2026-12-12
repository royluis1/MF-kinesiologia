import { describe, expect, it } from "vitest";
import {
  localDateTimeToInstant,
  obtenerDisponibilidad,
  openNextWeek,
  validarReserva,
  type BookingContext,
  type BookingReservation,
} from "./domain";

const timezone = "America/Argentina/Buenos_Aires";
const now = new Date("2026-12-12T16:00:00.000Z");
const category = {
  id: "kin-cat",
  nombre: "Kinesiología",
  area: "KINESIOLOGIA" as const,
  usaCamilla: true,
  duracionBloques: 2,
  activa: true,
};
const pack = {
  id: "pack-kin",
  userId: "patient-1",
  area: "KINESIOLOGIA" as const,
  clasesTotales: 10,
  clasesPorSemana: 2,
  fechaCompra: new Date("2026-12-01T12:00:00.000Z"),
  fechaVencimiento: "2026-12-31",
};
const start = localDateTimeToInstant("2026-12-14", "09:00", timezone);

function makeContext(
  overrides: Partial<BookingContext> = {},
): BookingContext {
  return {
    usuario: {
      id: "patient-1",
      rol: "PACIENTE",
      activo: true,
      nivelPilates: null,
    },
    configuracion: {
      zonaHoraria: timezone,
      cupoTotalBloque: 10,
      camillas: 1,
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
    ],
    cierres: [],
    packs: [pack],
    reservasUsuario: [],
    reservasSemana: [],
    ahora: now,
    ...overrides,
  };
}

function reservation(
  id: string,
  startAt: Date,
  options: Partial<BookingReservation> = {},
): BookingReservation {
  return {
    id,
    userId: "patient-2",
    packId: "other-pack",
    area: "KINESIOLOGIA",
    categoriaId: "kin-other",
    fechaHoraInicio: startAt,
    bloques: 1,
    estado: "RESERVADA",
    usaCamilla: false,
    nivelPilates: null,
    ...options,
  };
}

describe("validarReserva", () => {
  it("rechaza un turno de una hora si la camilla está ocupada en el segundo bloque", () => {
    const secondBlock = localDateTimeToInstant(
      "2026-12-14",
      "09:30",
      timezone,
    );
    const context = makeContext({
      reservasSemana: [
        reservation("second-block", secondBlock, { usaCamilla: true }),
      ],
    });

    expect(() => validarReserva(context, category.id, start)).toThrowError(
      expect.objectContaining({ code: "NO_BED" }),
    );
  });

  it("rechaza un pack que vence antes de la fecha del turno", () => {
    const expiredPack = { ...pack, fechaVencimiento: "2026-12-13" };

    expect(() =>
      validarReserva(
        makeContext({ packs: [expiredPack] }),
        category.id,
        start,
      ),
    ).toThrowError(expect.objectContaining({ code: "PACK_EXPIRED" }));
  });

  it("aplica el límite de dos clases por semana del pack", () => {
    const priorReservations = [
      reservation(
        "first-this-week",
        localDateTimeToInstant("2026-12-14", "09:00", timezone),
        { userId: "patient-1", packId: pack.id },
      ),
      reservation(
        "second-this-week",
        localDateTimeToInstant("2026-12-14", "10:00", timezone),
        { userId: "patient-1", packId: pack.id },
      ),
    ];
    const laterStart = localDateTimeToInstant(
      "2026-12-14",
      "11:00",
      timezone,
    );

    expect(() =>
      validarReserva(
        makeContext({ reservasUsuario: priorReservations }),
        category.id,
        laterStart,
      ),
    ).toThrowError(expect.objectContaining({ code: "WEEKLY_LIMIT" }));
  });

  it("no permite usar un pack de Pilates en Kinesiología", () => {
    const pilatesPack = {
      ...pack,
      id: "pack-pilates",
      area: "PILATES" as const,
    };

    expect(() =>
      validarReserva(
        makeContext({ packs: [pilatesPack] }),
        category.id,
        start,
      ),
    ).toThrowError(expect.objectContaining({ code: "NO_ACTIVE_PACK" }));
  });

  it("rechaza un turno duplicado o que se superpone con otro del mismo paciente", () => {
    const existing = reservation("already-booked", start, {
      userId: "patient-1",
      packId: pack.id,
    });

    expect(() =>
      validarReserva(
        makeContext({ reservasUsuario: [existing] }),
        category.id,
        start,
      ),
    ).toThrowError(
      expect.objectContaining({ code: "DUPLICATE_RESERVATION" }),
    );
  });

  it("abre la semana siguiente solo después de la hora del sábado configurada", () => {
    const config = {
      zonaHoraria: timezone,
      horaAperturaSemana: "12:00",
    };

    expect(
      openNextWeek(new Date("2026-12-12T14:59:00.000Z"), config),
    ).toBeNull();
    expect(openNextWeek(now, config)).toBe("2026-12-14");
    expect(
      openNextWeek(now, { ...config, horaAperturaSemana: null }),
    ).toBeNull();
  });
});

describe("obtenerDisponibilidad", () => {
  it("mantiene los horarios cerrados y muestra el motivo del cierre", () => {
    const context = makeContext({
      cierres: [
        {
          fechaDesde: "2026-12-14",
          fechaHasta: "2026-12-14",
          motivo: "Feriado local",
          franjas: [],
        },
      ],
    });

    const slots = obtenerDisponibilidad(
      "KINESIOLOGIA",
      "2026-12-14",
      context.usuario,
      context,
    );

    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((slot) => slot.estado === "SIN_ACTIVIDAD")).toBe(true);
    expect(slots[0].motivo).toBe("Feriado local");
  });

  it("interpreta un cierre sin fechaHasta como un solo día", () => {
    const context = makeContext({
      ahora: new Date("2026-12-19T16:00:00.000Z"),
      cierres: [
        {
          fechaDesde: "2026-12-14",
          fechaHasta: null,
          motivo: "Feriado local",
          franjas: [],
        },
      ],
    });

    const slots = obtenerDisponibilidad(
      "KINESIOLOGIA",
      "2026-12-21",
      context.usuario,
      context,
    );

    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((slot) => slot.estado === "DISPONIBLE")).toBe(true);
  });

  it("marca los horarios de Pilates de otro nivel", () => {
    const pilatesCategory = {
      ...category,
      id: "pilates",
      nombre: "Pilates",
      area: "PILATES" as const,
      usaCamilla: null,
      duracionBloques: null,
    };
    const pilatesPack = {
      ...pack,
      id: "pack-pilates",
      area: "PILATES" as const,
    };
    const context = makeContext({
      usuario: {
        ...makeContext().usuario,
        nivelPilates: "AVANZADO",
      },
      categorias: [pilatesCategory],
      horarios: [
        {
          area: "PILATES",
          dia: "LUNES",
          horaInicio: "09:00",
          horaFin: "11:00",
          nivel: "PRINCIPIANTE",
        },
      ],
      packs: [pilatesPack],
    });

    const slots = obtenerDisponibilidad(
      "PILATES",
      "2026-12-14",
      context.usuario,
      context,
    );

    expect(slots).toHaveLength(2);
    expect(slots.every((slot) => slot.estado === "NIVEL_NO_CORRESPONDE")).toBe(
      true,
    );
  });

  it("marca como no disponible el turno que se superpone con una reserva propia", () => {
    const existing = reservation("already-booked", start, {
      userId: "patient-1",
      packId: pack.id,
    });
    const context = makeContext({
      reservasUsuario: [existing],
      configuracion: {
        ...makeContext().configuracion,
        cupoTotalBloque: 12,
      },
    });

    const slots = obtenerDisponibilidad(
      "KINESIOLOGIA",
      "2026-12-14",
      context.usuario,
      context,
    );
    const duplicate = slots.find((slot) => slot.inicio === start.toISOString());

    expect(duplicate).toMatchObject({
      estado: "TURNO_SUPERPUESTO",
      motivo: "Ya tenés otro turno que se superpone con este horario.",
    });
  });
});

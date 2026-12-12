import { describe, expect, it } from "vitest";
import {
  localDateTimeToInstant,
  type BookingReservation,
  type WeeklySchedule,
} from "./reservations/domain";
import { buildKinesiologyCalendar } from "./admin-calendar";

const timezone = "America/Argentina/Buenos_Aires";

describe("agenda administrativa de Kinesiología", () => {
  it("cuenta una reserva de una hora en cada bloque de 30 minutos que ocupa", () => {
    const schedules: WeeklySchedule[] = [
      {
        area: "KINESIOLOGIA",
        dia: "LUNES",
        horaInicio: "09:00",
        horaFin: "10:00",
        nivel: null,
      },
    ];
    const reservation: BookingReservation & {
      nombre: string;
      celular: string | null;
      categoria: string;
    } = {
      id: "reservation-1",
      userId: "patient-1",
      packId: "pack-1",
      area: "KINESIOLOGIA",
      categoriaId: "category-1",
      fechaHoraInicio: localDateTimeToInstant(
        "2026-12-14",
        "09:00",
        timezone,
      ),
      bloques: 2,
      estado: "RESERVADA",
      usaCamilla: true,
      nivelPilates: null,
      nombre: "Ana Pérez",
      celular: "2657000000",
      categoria: "Terapia",
    };

    const blocks = buildKinesiologyCalendar(
      "2026-12-14",
      schedules,
      [reservation],
      {
        zonaHoraria: timezone,
        cupoTotalBloque: 10,
        camillas: 2,
        cuposTemporada: [],
      },
    );

    expect(blocks).toMatchObject([
      { inicio: "09:00", reservados: 1, camillasOcupadas: 1 },
      { inicio: "09:30", reservados: 1, camillasOcupadas: 1 },
    ]);
  });
});

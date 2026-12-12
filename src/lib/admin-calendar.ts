import {
  addDays,
  dayOfWeek,
  localDateTimeToInstant,
  timeFromMinutes,
  timeToMinutes,
  type BookingArea,
  type BookingCategory,
  type BookingReservation,
  type DateKey,
  type PilatesLevel,
  type ReservationState,
  type WeeklySchedule,
} from "./reservations/domain";

export type AdminCalendarReservation = Pick<
  BookingReservation,
  | "id"
  | "userId"
  | "area"
  | "categoriaId"
  | "fechaHoraInicio"
  | "bloques"
  | "estado"
  | "usaCamilla"
  | "nivelPilates"
> & {
  nombre: string;
  celular: string | null;
  categoria: string;
};

export type KinesiologyCalendarBlock = {
  fecha: DateKey;
  inicio: string;
  fin: string;
  reservados: number;
  cupoTotal: number;
  camillasOcupadas: number;
  camillas: number;
  reservas: AdminCalendarReservation[];
};

export function buildKinesiologyCalendar(
  weekStart: DateKey,
  schedules: WeeklySchedule[],
  reservations: AdminCalendarReservation[],
  config: {
    zonaHoraria: string;
    cupoTotalBloque: number;
    camillas: number;
    cuposTemporada: {
      desde: DateKey;
      hasta: DateKey;
      cupoTotalBloque: number;
    }[];
  },
): KinesiologyCalendarBlock[] {
  const blocks: KinesiologyCalendarBlock[] = [];
  for (let dayOffset = 0; dayOffset < 6; dayOffset += 1) {
    const date = addDays(weekStart, dayOffset);
    const day = dayOfWeek(date);
    for (const schedule of schedules) {
      if (schedule.area !== "KINESIOLOGIA" || schedule.dia !== day) continue;

      const startMinute = timeToMinutes(schedule.horaInicio);
      const endMinute = timeToMinutes(schedule.horaFin);
      for (let minute = startMinute; minute + 30 <= endMinute; minute += 30) {
        const start = timeFromMinutes(minute);
        const end = timeFromMinutes(minute + 30);
        const startAt = localDateTimeToInstant(
          date,
          start,
          config.zonaHoraria,
        );
        const endAt = new Date(startAt.getTime() + 30 * 60_000);
        const overlappingReservations = reservations.filter((reservation) => {
          if (
            reservation.area !== "KINESIOLOGIA" ||
            reservation.estado === "CANCELADA_PACIENTE" ||
            reservation.estado === "CANCELADA_PERSONAL" ||
            reservation.estado === "CANCELADA_CENTRO"
          ) {
            return false;
          }
          const reservationEnd = new Date(
            reservation.fechaHoraInicio.getTime() +
              reservation.bloques * 30 * 60_000,
          );
          return (
            reservation.fechaHoraInicio < endAt &&
            reservationEnd > startAt
          );
        });
        const activeReservations = overlappingReservations.filter(
          (reservation) => reservation.estado === "RESERVADA",
        );
        const seasonalCapacity = config.cuposTemporada.find(
          (range) => date >= range.desde && date <= range.hasta,
        );

        blocks.push({
          fecha: date,
          inicio: start,
          fin: end,
          reservados: activeReservations.length,
          cupoTotal:
            seasonalCapacity?.cupoTotalBloque ?? config.cupoTotalBloque,
          camillasOcupadas: activeReservations.filter(
            (reservation) => reservation.usaCamilla !== false,
          ).length,
          camillas: config.camillas,
          reservas: overlappingReservations,
        });
      }
    }
  }
  return blocks.sort(
    (left, right) =>
      left.fecha.localeCompare(right.fecha) ||
      left.inicio.localeCompare(right.inicio),
  );
}

export type StaffBookingOption = {
  fechaHoraInicio: string;
  label: string;
};

export type StaffBookingCategory = {
  id: string;
  nombre: string;
  area: BookingArea;
  options: StaffBookingOption[];
};

export function buildStaffBookingCategories(
  weekStart: DateKey,
  area: BookingArea,
  schedules: WeeklySchedule[],
  categories: BookingCategory[],
  level: PilatesLevel | null,
  timeZone: string,
): StaffBookingCategory[] {
  const grouped = categories
    .filter((category) => category.area === area && category.activa)
    .map((category) => {
      if (area === "KINESIOLOGIA" && category.usaCamilla === null) {
        return { id: category.id, nombre: category.nombre, area, options: [] };
      }

      const blocks =
        area === "PILATES" ? 2 : category.duracionBloques;
      if (
        blocks === null ||
        (area === "KINESIOLOGIA" && blocks !== 1 && blocks !== 2)
      ) {
        return { id: category.id, nombre: category.nombre, area, options: [] };
      }
      const durationMinutes = blocks * 30;
      const step = area === "PILATES" ? 60 : 30;
      const options: StaffBookingOption[] = [];
      for (let dayOffset = 0; dayOffset < 6; dayOffset += 1) {
        const date = addDays(weekStart, dayOffset);
        const day = dayOfWeek(date);
        for (const schedule of schedules) {
          if (
            schedule.area !== area ||
            schedule.dia !== day ||
            (area === "PILATES" &&
              (level === null || schedule.nivel !== level))
          ) {
            continue;
          }

          const scheduleStart = timeToMinutes(schedule.horaInicio);
          const scheduleEnd = timeToMinutes(schedule.horaFin);
          for (
            let minute = scheduleStart;
            minute + durationMinutes <= scheduleEnd;
            minute += step
          ) {
            const time = timeFromMinutes(minute);
            const instant = localDateTimeToInstant(
              date,
              time,
              timeZone,
            );
            options.push({
              fechaHoraInicio: instant.toISOString(),
              label: `${date} · ${time}`,
            });
          }
        }
      }
      return { id: category.id, nombre: category.nombre, area, options };
    });

  return grouped;
}

export function formatAdminReservationState(state: ReservationState) {
  switch (state) {
    case "RESERVADA":
      return "Reservada";
    case "ASISTIO":
      return "Asistió";
    case "AUSENTE":
      return "Faltó";
    case "CANCELADA_PACIENTE":
      return "Canceló el paciente";
    case "CANCELADA_PERSONAL":
      return "Canceló el personal";
    case "CANCELADA_CENTRO":
      return "Canceló el centro";
  }
}

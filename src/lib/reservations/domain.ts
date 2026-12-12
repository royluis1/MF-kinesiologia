export type BookingArea = "KINESIOLOGIA" | "PILATES";
export type PilatesLevel = "PRINCIPIANTE" | "MEDIO" | "AVANZADO";
export type BookingUserRole = "PACIENTE" | "SECRETARIA" | "DUENO";
export const DEFAULT_TIME_ZONE = "America/Argentina/Buenos_Aires";
export type BookingDay =
  | "LUNES"
  | "MARTES"
  | "MIERCOLES"
  | "JUEVES"
  | "VIERNES"
  | "SABADO"
  | "DOMINGO";
export type ReservationState =
  | "RESERVADA"
  | "ASISTIO"
  | "AUSENTE"
  | "CANCELADA_PACIENTE"
  | "CANCELADA_PERSONAL"
  | "CANCELADA_CENTRO";
export type AvailabilityState =
  | "DISPONIBLE"
  | "COMPLETO"
  | "SIN_ACTIVIDAD"
  | "SIN_CAMILLA"
  | "FUERA_DE_VENTANA"
  | "PACK_VENCIDO"
  | "NIVEL_NO_CORRESPONDE"
  | "TURNO_SUPERPUESTO"
  | "SIN_PACK"
  | "SIN_CLASES"
  | "LIMITE_SEMANAL";
export type DateKey = string;

export type BookingUser = {
  id: string;
  rol: BookingUserRole;
  activo: boolean;
  nivelPilates: PilatesLevel | null;
};

export type BookingCategory = {
  id: string;
  nombre: string;
  area: BookingArea;
  usaCamilla: boolean | null;
  duracionBloques: number | null;
  activa: boolean;
};

export type BookingPack = {
  id: string;
  userId: string;
  area: BookingArea;
  clasesTotales: number;
  clasesPorSemana: number;
  fechaCompra: Date;
  fechaVencimiento: DateKey;
};

export type BookingReservation = {
  id: string;
  userId: string;
  packId: string;
  area: BookingArea;
  categoriaId: string;
  fechaHoraInicio: Date;
  bloques: number;
  estado: ReservationState;
  usaCamilla: boolean | null;
  nivelPilates: PilatesLevel | null;
};

export type WeeklySchedule = {
  area: BookingArea;
  dia: BookingDay;
  horaInicio: string;
  horaFin: string;
  nivel: PilatesLevel | null;
};

export type ClosurePeriod = {
  area: BookingArea | null;
  categoriaId: string | null;
  horaInicio: string;
  horaFin: string;
};

export type ActivityClosure = {
  fechaDesde: DateKey;
  fechaHasta: DateKey | null;
  motivo: string;
  franjas: ClosurePeriod[];
};

export type BookingConfig = {
  zonaHoraria: string;
  cupoTotalBloque: number;
  camillas: number;
  cupoPilates: number;
  horasLimiteCancelacion: number;
  horaAperturaSemana: string | null;
  cuposTemporada: {
    desde: DateKey;
    hasta: DateKey;
    cupoTotalBloque: number;
  }[];
};

export type BookingContext = {
  usuario: BookingUser;
  configuracion: BookingConfig;
  categorias: BookingCategory[];
  horarios: WeeklySchedule[];
  cierres: ActivityClosure[];
  packs: BookingPack[];
  reservasUsuario: BookingReservation[];
  reservasSemana: BookingReservation[];
  ahora: Date;
};

export type AvailabilitySlot = {
  area: BookingArea;
  fecha: DateKey;
  inicio: string;
  fin: string;
  categoriaId: string;
  categoria: string;
  bloques: number;
  nivel: PilatesLevel | null;
  estado: AvailabilityState;
  motivo: string | null;
};

export type BookingRuleErrorCode =
  | "INVALID_DATE"
  | "INVALID_WEEK_START"
  | "WEEK_NOT_OPEN"
  | "DAY_CLOSED"
  | "NO_ACTIVITY"
  | "CATEGORY_NOT_AVAILABLE"
  | "CATEGORY_CONFIGURATION_MISSING"
  | "NO_ACTIVE_PACK"
  | "PACK_EXPIRED"
  | "NO_CLASSES"
  | "WEEKLY_LIMIT"
  | "FULL"
  | "NO_BED"
  | "DUPLICATE_RESERVATION"
  | "LEVEL_MISMATCH"
  | "RESERVATION_NOT_FOUND"
  | "RESERVATION_NOT_ACTIVE"
  | "RESERVATION_CHANGED"
  | "NOT_RESERVATION_OWNER"
  | "CANCELLATION_TOO_LATE"
  | "RESCHEDULE_OUTSIDE_WEEK"
  | "OWNER_REQUIRED"
  | "DAY_ALREADY_CLOSED"
  | "INVALID_CLOSURE_REASON"
  | "INVALID_CLOSURE_RANGE"
  | "CLOSURE_RANGE_OVERLAP"
  | "CLOSURE_RESERVATION_NOT_PENDING"
  | "USER_NOT_ALLOWED"
  | "ACTOR_NOT_ALLOWED";

export class BookingRuleError extends Error {
  constructor(
    public readonly code: BookingRuleErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "BookingRuleError";
  }
}

const DAY_NAMES: readonly BookingDay[] = [
  "DOMINGO",
  "LUNES",
  "MARTES",
  "MIERCOLES",
  "JUEVES",
  "VIERNES",
  "SABADO",
];
const MINUTES_PER_DAY = 24 * 60;
const BLOCK_MINUTES = 30;

export function toDateKey(value: Date | string): DateKey {
  if (typeof value === "string") {
    if (!isValidDateKey(value)) {
      throw new BookingRuleError("INVALID_DATE", "La fecha no es válida.");
    }
    return value;
  }

  if (Number.isNaN(value.getTime())) {
    throw new BookingRuleError("INVALID_DATE", "La fecha no es válida.");
  }

  return value.toISOString().slice(0, 10);
}

function isValidDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function addDays(date: DateKey, days: number): DateKey {
  const value = new Date(`${toDateKey(date)}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function startOfWeek(date: DateKey): DateKey {
  const value = new Date(`${toDateKey(date)}T00:00:00.000Z`);
  const daysSinceMonday = (value.getUTCDay() + 6) % 7;
  value.setUTCDate(value.getUTCDate() - daysSinceMonday);
  return value.toISOString().slice(0, 10);
}

export function localDateKey(value: Date, timeZone: string): DateKey {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const fields = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

export function dayOfWeek(date: DateKey): BookingDay {
  return DAY_NAMES[new Date(`${toDateKey(date)}T00:00:00.000Z`).getUTCDay()];
}

function timeParts(time: string) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(time);
  if (!match) {
    throw new BookingRuleError("INVALID_DATE", `La hora ${time} no es válida.`);
  }
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

export function timeToMinutes(time: string): number {
  const { hour, minute } = timeParts(time);
  return hour * 60 + minute;
}

export function timeFromMinutes(minutes: number): string {
  const normalized = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hour = Math.floor(normalized / 60);
  const minute = normalized % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function zonedParts(value: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const fields = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return {
    year: Number(fields.year),
    month: Number(fields.month),
    day: Number(fields.day),
    hour: Number(fields.hour),
    minute: Number(fields.minute),
    second: Number(fields.second),
  };
}

export function localDateTimeToInstant(
  date: DateKey,
  time: string,
  timeZone: string,
): Date {
  const { hour, minute } = timeParts(time);
  const [year, month, day] = toDateKey(date).split("-").map(Number);
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  let guess = targetAsUtc;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const local = zonedParts(new Date(guess), timeZone);
    const representedAsUtc = Date.UTC(
      local.year,
      local.month - 1,
      local.day,
      local.hour,
      local.minute,
      local.second,
    );
    const difference = targetAsUtc - representedAsUtc;
    if (difference === 0) {
      return new Date(guess);
    }
    guess += difference;
  }

  return new Date(guess);
}

export function localTime(value: Date, timeZone: string): string {
  const { hour, minute } = zonedParts(value, timeZone);
  return timeFromMinutes(hour * 60 + minute);
}

export function isClassConsumed(state: ReservationState): boolean {
  return state !== "CANCELADA_PACIENTE" && state !== "CANCELADA_CENTRO";
}

export function classesUsed(packId: string, reservations: BookingReservation[]) {
  return reservations.filter(
    (reservation) =>
      reservation.packId === packId && isClassConsumed(reservation.estado),
  ).length;
}

export function remainingClasses(
  pack: BookingPack,
  reservations: BookingReservation[],
  onDate: DateKey,
): number {
  if (pack.fechaVencimiento < onDate) {
    return 0;
  }
  return Math.max(0, pack.clasesTotales - classesUsed(pack.id, reservations));
}

export function classesUsedInWeek(
  packId: string,
  weekStart: DateKey,
  reservations: BookingReservation[],
  timeZone: string,
): number {
  const weekEnd = addDays(weekStart, 7);
  return reservations.filter((reservation) => {
    if (reservation.packId !== packId || !isClassConsumed(reservation.estado)) {
      return false;
    }
    const date = localDateKey(reservation.fechaHoraInicio, timeZone);
    return date >= weekStart && date < weekEnd;
  }).length;
}

export function openNextWeek(
  now: Date,
  config: Pick<BookingConfig, "horaAperturaSemana" | "zonaHoraria">,
): DateKey | null {
  if (!config.horaAperturaSemana) {
    return null;
  }

  const currentWeek = startOfWeek(localDateKey(now, config.zonaHoraria));
  const saturday = addDays(currentWeek, 5);
  const opensAt = localDateTimeToInstant(
    saturday,
    config.horaAperturaSemana,
    config.zonaHoraria,
  );
  return now.getTime() >= opensAt.getTime() ? addDays(currentWeek, 7) : null;
}

export function isWeekOpen(
  weekStart: DateKey,
  now: Date,
  config: Pick<BookingConfig, "horaAperturaSemana" | "zonaHoraria">,
): boolean {
  const normalizedWeek = toDateKey(weekStart);
  if (normalizedWeek !== startOfWeek(normalizedWeek)) {
    throw new BookingRuleError(
      "INVALID_WEEK_START",
      "La semana debe comenzar un lunes.",
    );
  }

  const currentWeek = startOfWeek(localDateKey(now, config.zonaHoraria));
  return (
    normalizedWeek === currentWeek ||
    normalizedWeek === openNextWeek(now, config)
  );
}

function reservationsInSlot(
  reservations: BookingReservation[],
  area: BookingArea,
  startAt: Date,
  endAt: Date,
  level: PilatesLevel | null,
): BookingReservation[] {
  return reservations.filter((reservation) => {
    if (reservation.estado !== "RESERVADA" || reservation.area !== area) {
      return false;
    }
    if (area === "PILATES" && reservation.nivelPilates !== level) {
      return false;
    }

    const reservationEnd =
      reservation.fechaHoraInicio.getTime() +
      reservation.bloques * BLOCK_MINUTES * 60_000;
    return (
      reservation.fechaHoraInicio.getTime() < endAt.getTime() &&
      reservationEnd > startAt.getTime()
    );
  });
}

function closureReason(
  context: BookingContext,
  area: BookingArea,
  categoryId: string,
  date: DateKey,
  start: string,
  end: string,
): string | null {
  const startMinute = timeToMinutes(start);
  const endMinute = timeToMinutes(end);

  for (const closure of context.cierres) {
    const closureEnd = closure.fechaHasta ?? closure.fechaDesde;
    if (
      date < closure.fechaDesde ||
      date > closureEnd
    ) {
      continue;
    }

    if (closure.franjas.length === 0) {
      return closure.motivo;
    }

    const matchingPeriod = closure.franjas.some((period) => {
      if (period.area && period.area !== area) {
        return false;
      }
      if (period.categoriaId && period.categoriaId !== categoryId) {
        return false;
      }
      return (
        timeToMinutes(period.horaInicio) < endMinute &&
        timeToMinutes(period.horaFin) > startMinute
      );
    });

    if (matchingPeriod) {
      return closure.motivo;
    }
  }

  return null;
}

function getMatchingSchedule(
  context: BookingContext,
  category: BookingCategory,
  date: DateKey,
  start: string,
  durationMinutes: number,
  preferredLevel: PilatesLevel | null,
): WeeklySchedule | null {
  const startMinute = timeToMinutes(start);
  const endMinute = startMinute + durationMinutes;
  const matching = context.horarios.filter((schedule) => {
    if (schedule.area !== category.area || schedule.dia !== dayOfWeek(date)) {
      return false;
    }
    const scheduleStart = timeToMinutes(schedule.horaInicio);
    const scheduleEnd = timeToMinutes(schedule.horaFin);
    const step = category.area === "KINESIOLOGIA" ? BLOCK_MINUTES : 60;
    return (
      startMinute >= scheduleStart &&
      endMinute <= scheduleEnd &&
      (startMinute - scheduleStart) % step === 0
    );
  });

  return (
    matching.find((schedule) => schedule.nivel === preferredLevel) ??
    matching[0] ??
    null
  );
}

function activePacks(context: BookingContext, area: BookingArea) {
  const today = localDateKey(
    context.ahora,
    context.configuracion.zonaHoraria,
  );
  return context.packs.filter(
    (pack) =>
      pack.userId === context.usuario.id &&
      pack.area === area &&
      pack.fechaCompra.getTime() <= context.ahora.getTime() &&
      pack.fechaVencimiento >= today,
  );
}

function packAvailability(
  context: BookingContext,
  area: BookingArea,
  date: DateKey,
): AvailabilityState | null {
  const areaPacks = context.packs.filter(
    (pack) => pack.userId === context.usuario.id && pack.area === area,
  );
  if (areaPacks.length === 0) {
    return "SIN_PACK";
  }

  const active = activePacks(context, area);
  if (active.length === 0) {
    return areaPacks.some((pack) => pack.fechaVencimiento < date)
      ? "PACK_VENCIDO"
      : "SIN_PACK";
  }

  const validForDate = active.filter((pack) => pack.fechaVencimiento >= date);
  if (validForDate.length === 0) {
    return "PACK_VENCIDO";
  }

  const withBalance = validForDate.filter(
    (pack) =>
      remainingClasses(pack, context.reservasUsuario, date) > 0,
  );
  if (withBalance.length === 0) {
    return "SIN_CLASES";
  }

  const weekStart = startOfWeek(date);
  const underWeeklyLimit = withBalance.some(
    (pack) =>
      classesUsedInWeek(
        pack.id,
        weekStart,
        context.reservasUsuario,
        context.configuracion.zonaHoraria,
      ) < pack.clasesPorSemana,
  );
  return underWeeklyLimit ? null : "LIMITE_SEMANAL";
}

function packReason(state: AvailabilityState) {
  switch (state) {
    case "PACK_VENCIDO":
      return "Tu pack vence antes de este turno o ya venció.";
    case "SIN_PACK":
      return "No tenés un pack activo para esta área.";
    case "SIN_CLASES":
      return "No te quedan clases disponibles en un pack vigente.";
    case "LIMITE_SEMANAL":
      return "Ya alcanzaste el límite de clases de tus packs esta semana.";
    default:
      return null;
  }
}

function capacityForDate(context: BookingContext, date: DateKey) {
  return (
    context.configuracion.cuposTemporada.find(
      (range) => date >= range.desde && date <= range.hasta,
    )?.cupoTotalBloque ?? context.configuracion.cupoTotalBloque
  );
}

function slotCapacityState(
  context: BookingContext,
  category: BookingCategory,
  startAt: Date,
  endAt: Date,
  blocks: number,
  level: PilatesLevel | null,
): AvailabilityState | null {
  if (category.area === "PILATES") {
    const occupied = reservationsInSlot(
      context.reservasSemana,
      "PILATES",
      startAt,
      endAt,
      level,
    ).length;
    return occupied >= context.configuracion.cupoPilates ? "COMPLETO" : null;
  }

  const occupiedByBlock: BookingReservation[][] = [];
  for (let index = 0; index < blocks; index += 1) {
    const blockStart = new Date(startAt.getTime() + index * BLOCK_MINUTES * 60_000);
    const blockEnd = new Date(blockStart.getTime() + BLOCK_MINUTES * 60_000);
    occupiedByBlock.push(
      reservationsInSlot(
        context.reservasSemana,
        "KINESIOLOGIA",
        blockStart,
        blockEnd,
        null,
      ),
    );
    if (
      occupiedByBlock[index].length >=
      capacityForDate(
        context,
        localDateKey(blockStart, context.configuracion.zonaHoraria),
      )
    ) {
      return "COMPLETO";
    }
  }

  if (category.usaCamilla) {
    const hasNoBed = occupiedByBlock.some(
      (occupied) =>
        occupied.filter((reservation) => reservation.usaCamilla !== false)
          .length >= context.configuracion.camillas,
    );
    if (hasNoBed) {
      return "SIN_CAMILLA";
    }
  }

  return null;
}

function hasOverlappingReservation(
  reservations: BookingReservation[],
  startAt: Date,
  endAt: Date,
) {
  return reservations.some((reservation) => {
    if (reservation.estado !== "RESERVADA") return false;
    const reservationEnd = new Date(
      reservation.fechaHoraInicio.getTime() +
        reservation.bloques * BLOCK_MINUTES * 60_000,
    );
    return reservation.fechaHoraInicio < endAt && reservationEnd > startAt;
  });
}

function availabilityReason(state: AvailabilityState) {
  switch (state) {
    case "COMPLETO":
      return "Cupo completo.";
    case "SIN_ACTIVIDAD":
      return "No hay actividad: el centro informó un cierre.";
    case "SIN_CAMILLA":
      return "No hay camillas disponibles en uno de los bloques.";
    case "FUERA_DE_VENTANA":
      return "Este turno todavía no está habilitado o ya pasó.";
    case "NIVEL_NO_CORRESPONDE":
      return "Este horario es para otro nivel de Pilates.";
    case "TURNO_SUPERPUESTO":
      return "Ya tenés otro turno que se superpone con este horario.";
    default:
      return packReason(state);
  }
}

function statusForSlot(
  context: BookingContext,
  category: BookingCategory,
  date: DateKey,
  start: string,
  end: string,
  startAt: Date,
  endAt: Date,
  blocks: number,
  schedule: WeeklySchedule,
): AvailabilityState {
  const weekStart = startOfWeek(date);
  if (
    !isWeekOpen(weekStart, context.ahora, context.configuracion) ||
    startAt.getTime() <= context.ahora.getTime()
  ) {
    return "FUERA_DE_VENTANA";
  }

  if (closureReason(context, category.area, category.id, date, start, end)) {
    return "SIN_ACTIVIDAD";
  }

  if (
    category.area === "PILATES" &&
    (context.usuario.nivelPilates === null ||
      context.usuario.nivelPilates !== schedule.nivel)
  ) {
    return "NIVEL_NO_CORRESPONDE";
  }

  const packState = packAvailability(context, category.area, date);
  if (packState) {
    return packState;
  }

  const capacityState = slotCapacityState(
    context,
    category,
    startAt,
    endAt,
    blocks,
    schedule.nivel,
  );
  if (capacityState) {
    return capacityState;
  }

  if (
    hasOverlappingReservation(
      context.reservasUsuario,
      startAt,
      endAt,
    )
  ) {
    return "TURNO_SUPERPUESTO";
  }

  return "DISPONIBLE";
}

export function obtenerDisponibilidad(
  area: BookingArea,
  fechaInicioSemana: DateKey | Date,
  usuario: BookingUser,
  context: BookingContext,
): AvailabilitySlot[] {
  const weekStart = toDateKey(fechaInicioSemana);
  if (weekStart !== startOfWeek(weekStart)) {
    throw new BookingRuleError(
      "INVALID_WEEK_START",
      "La semana debe comenzar un lunes.",
    );
  }

  const categories = context.categorias.filter(
    (category) => category.activa && category.area === area,
  );
  const slots: AvailabilitySlot[] = [];

  for (let dayOffset = 0; dayOffset < 6; dayOffset += 1) {
    const date = addDays(weekStart, dayOffset);
    const day = dayOfWeek(date);
    const schedules = context.horarios.filter(
      (schedule) => schedule.area === area && schedule.dia === day,
    );

    for (const schedule of schedules) {
      const startMinute = timeToMinutes(schedule.horaInicio);
      const scheduleEnd = timeToMinutes(schedule.horaFin);
      const step = area === "KINESIOLOGIA" ? BLOCK_MINUTES : 60;

      for (const category of categories) {
        if (
          area === "KINESIOLOGIA" &&
          ((category.duracionBloques !== 1 && category.duracionBloques !== 2) ||
            category.usaCamilla === null)
        ) {
          throw new BookingRuleError(
            "CATEGORY_CONFIGURATION_MISSING",
            `Falta confirmar la duración de ${category.nombre}.`,
          );
        }

        const blocks = area === "PILATES" ? 2 : category.duracionBloques!;
        const duration = blocks * BLOCK_MINUTES;
        for (
          let start = startMinute;
          start + duration <= scheduleEnd;
          start += step
        ) {
          const end = start + duration;
          const inicio = timeFromMinutes(start);
          const fin = timeFromMinutes(end);
          const startAt = localDateTimeToInstant(
            date,
            inicio,
            context.configuracion.zonaHoraria,
          );
          const endAt = new Date(startAt.getTime() + duration * 60_000);
          const status = statusForSlot(
            { ...context, usuario },
            category,
            date,
            inicio,
            fin,
            startAt,
            endAt,
            blocks,
            schedule,
          );
          const closureMessage =
            status === "SIN_ACTIVIDAD"
              ? closureReason(
                  context,
                  category.area,
                  category.id,
                  date,
                  inicio,
                  fin,
                )
              : null;

          slots.push({
            area,
            fecha: date,
            inicio: startAt.toISOString(),
            fin: endAt.toISOString(),
            categoriaId: category.id,
            categoria: category.nombre,
            bloques: blocks,
            nivel: schedule.nivel,
            estado: status,
            motivo:
              status === "DISPONIBLE"
                ? null
                : closureMessage ?? availabilityReason(status),
          });
        }
      }
    }
  }

  return slots.sort((left, right) => left.inicio.localeCompare(right.inicio));
}

function hasDayActivity(
  context: BookingContext,
  category: BookingCategory,
  date: DateKey,
  start: string,
  duration: number,
  level: PilatesLevel | null,
) {
  return getMatchingSchedule(
    context,
    category,
    date,
    start,
    duration,
    level,
  );
}

function selectPack(
  context: BookingContext,
  area: BookingArea,
  date: DateKey,
): BookingPack {
  const candidates = activePacks(context, area);
  if (candidates.length === 0) {
    throw new BookingRuleError(
      "NO_ACTIVE_PACK",
      "No tenés un pack activo para esta área.",
    );
  }

  const validForDate = candidates.filter(
    (pack) => pack.fechaVencimiento >= date,
  );
  if (validForDate.length === 0) {
    throw new BookingRuleError(
      "PACK_EXPIRED",
      "El pack vence antes de la fecha del turno.",
    );
  }

  const withBalance = validForDate.filter(
    (pack) => remainingClasses(pack, context.reservasUsuario, date) > 0,
  );
  if (withBalance.length === 0) {
    throw new BookingRuleError(
      "NO_CLASSES",
      "No te quedan clases disponibles en un pack vigente.",
    );
  }

  const weekStart = startOfWeek(date);
  const underLimit = withBalance.filter(
    (pack) =>
      classesUsedInWeek(
        pack.id,
        weekStart,
        context.reservasUsuario,
        context.configuracion.zonaHoraria,
      ) < pack.clasesPorSemana,
  );
  if (underLimit.length === 0) {
    throw new BookingRuleError(
      "WEEKLY_LIMIT",
      "Ya alcanzaste el límite de clases permitidas esta semana.",
    );
  }

  return underLimit.sort(
    (left, right) =>
      left.fechaVencimiento.localeCompare(right.fechaVencimiento) ||
      left.fechaCompra.getTime() - right.fechaCompra.getTime(),
  )[0];
}

export function validarReserva(
  context: BookingContext,
  categoriaId: string,
  inicio: Date,
): {
  categoria: BookingCategory;
  pack: BookingPack;
  bloques: number;
  nivelPilates: PilatesLevel | null;
} {
  if (!context.usuario.activo || context.usuario.rol !== "PACIENTE") {
    throw new BookingRuleError(
      "USER_NOT_ALLOWED",
      "Solo una cuenta paciente activa puede reservar.",
    );
  }

  if (Number.isNaN(inicio.getTime())) {
    throw new BookingRuleError("INVALID_DATE", "La fecha del turno no es válida.");
  }
  const date = localDateKey(inicio, context.configuracion.zonaHoraria);
  const weekStart = startOfWeek(date);
  if (
    !isWeekOpen(weekStart, context.ahora, context.configuracion) ||
    inicio.getTime() <= context.ahora.getTime()
  ) {
    throw new BookingRuleError(
      "WEEK_NOT_OPEN",
      "La semana o el horario todavía no está habilitado.",
    );
  }

  const categoria = context.categorias.find(
    (item) => item.id === categoriaId && item.activa,
  );
  if (!categoria) {
    throw new BookingRuleError(
      "CATEGORY_NOT_AVAILABLE",
      "La categoría no está activa.",
    );
  }

  if (dayOfWeek(date) === "DOMINGO") {
    throw new BookingRuleError(
      "NO_ACTIVITY",
      "No hay actividad los domingos.",
    );
  }

  let blocks: number;
  if (categoria.area === "KINESIOLOGIA") {
    if (
      (categoria.duracionBloques !== 1 && categoria.duracionBloques !== 2) ||
      categoria.usaCamilla === null
    ) {
      throw new BookingRuleError(
        "CATEGORY_CONFIGURATION_MISSING",
        `Falta confirmar la configuración de ${categoria.nombre}.`,
      );
    }
    blocks = categoria.duracionBloques;
  } else {
    blocks = 2;
  }

  const durationMinutes = blocks * BLOCK_MINUTES;
  const startParts = zonedParts(inicio, context.configuracion.zonaHoraria);
  if (startParts.second !== 0 || inicio.getUTCMilliseconds() !== 0) {
    throw new BookingRuleError(
      "NO_ACTIVITY",
      "El turno debe comenzar en un horario programado.",
    );
  }
  const start = localTime(inicio, context.configuracion.zonaHoraria);
  const end = timeFromMinutes(timeToMinutes(start) + durationMinutes);
  if (closureReason(context, categoria.area, categoria.id, date, start, end)) {
    throw new BookingRuleError(
      "DAY_CLOSED",
      "No se puede reservar: el centro informó un cierre.",
    );
  }

  const schedule = hasDayActivity(
    context,
    categoria,
    date,
    start,
    durationMinutes,
    context.usuario.nivelPilates,
  );
  if (!schedule) {
    throw new BookingRuleError(
      "NO_ACTIVITY",
      "Ese horario no tiene actividad programada.",
    );
  }

  const pack = selectPack(context, categoria.area, date);

  const endAt = new Date(inicio.getTime() + durationMinutes * 60_000);
  const capacityState = slotCapacityState(
    context,
    categoria,
    inicio,
    endAt,
    blocks,
    schedule.nivel,
  );
  if (capacityState === "COMPLETO") {
    throw new BookingRuleError("FULL", "El turno está completo.");
  }
  if (capacityState === "SIN_CAMILLA") {
    throw new BookingRuleError(
      "NO_BED",
      "No hay camilla disponible en todos los bloques del turno.",
    );
  }

  if (
    categoria.area === "PILATES" &&
    (context.usuario.nivelPilates === null ||
      context.usuario.nivelPilates !== schedule.nivel)
  ) {
    throw new BookingRuleError(
      "LEVEL_MISMATCH",
      "Solo podés reservar horarios de tu nivel de Pilates.",
    );
  }

  if (hasOverlappingReservation(context.reservasUsuario, inicio, endAt)) {
    throw new BookingRuleError(
      "DUPLICATE_RESERVATION",
      "Ya tenés otro turno que se superpone con este horario.",
    );
  }

  return {
    categoria,
    pack,
    bloques: blocks,
    nivelPilates:
      categoria.area === "PILATES" ? context.usuario.nivelPilates : null,
  };
}

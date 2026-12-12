import "server-only";
import { getPrismaClient } from "@/lib/prisma";
import {
  addDays,
  BookingRuleError,
  localDateKey,
  startOfWeek,
  type AvailabilitySlot,
  type BookingArea,
  type DateKey,
} from "@/lib/reservations/domain";
import {
  abrirSemanaSiguiente,
  obtenerDisponibilidad,
  saldoPorArea,
} from "@/lib/reservations/server";

type PatientIdentity = {
  id: string;
  nivelPilates: "PRINCIPIANTE" | "MEDIO" | "AVANZADO" | null;
};

export async function getPatientReservationWeek(
  area: BookingArea,
  patient: PatientIdentity,
  requestedWeek?: string,
) {
  const configuration = await getPrismaClient().configuracion.findUnique({
    where: { id: 1 },
    select: {
      zonaHoraria: true,
      horaAperturaSemana: true,
    },
  });

  if (!configuration) {
    return { kind: "missing-configuration" as const };
  }

  const now = new Date();
  const today = localDateKey(now, configuration.zonaHoraria);
  const currentWeek = startOfWeek(today);
  const nextWeek = abrirSemanaSiguiente(
    {
      zonaHoraria: configuration.zonaHoraria,
      horaAperturaSemana: configuration.horaAperturaSemana
        ? `${String(configuration.horaAperturaSemana.getUTCHours()).padStart(2, "0")}:${String(configuration.horaAperturaSemana.getUTCMinutes()).padStart(2, "0")}`
        : null,
    },
    now,
  );
  const defaultWeek =
    today > addDays(currentWeek, 5) && nextWeek ? nextWeek : currentWeek;
  const isAllowedWeek =
    requestedWeek === currentWeek || requestedWeek === nextWeek;
  const selectedWeek = isAllowedWeek
    ? (requestedWeek as DateKey)
    : defaultWeek;
  let slots: AvailabilitySlot[] = [];
  let configurationError: string | null = null;

  if (area !== "PILATES" || patient.nivelPilates !== null) {
    try {
      slots = await obtenerDisponibilidad(area, selectedWeek, {
        id: patient.id,
        rol: "PACIENTE",
        activo: true,
        nivelPilates: patient.nivelPilates,
      });
    } catch (error) {
      if (
        error instanceof BookingRuleError &&
        error.code === "CATEGORY_CONFIGURATION_MISSING"
      ) {
        configurationError = error.message;
      } else {
        throw error;
      }
    }
  }

  const balances = await saldoPorArea({ id: patient.id });
  return {
    kind: "ready" as const,
    balances,
    configurationError,
    currentWeek,
    nextWeek,
    selectedWeek,
    slots,
  };
}

export function formatDateKey(
  date: DateKey,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "numeric",
  },
) {
  return new Intl.DateTimeFormat("es-AR", {
    ...options,
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00.000Z`));
}

export function formatWeekRange(weekStart: DateKey) {
  const dateOptions = { day: "numeric", month: "long" } as const;
  return `Semana del ${formatDateKey(weekStart, dateOptions)} al ${formatDateKey(
    addDays(weekStart, 5),
    dateOptions,
  )}`;
}

export function formatReservationDate(value: Date) {
  return value.toLocaleString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Argentina/Buenos_Aires",
  });
}

export function formatArea(area: BookingArea) {
  return area === "KINESIOLOGIA" ? "Kinesiología" : "Pilates";
}

export function formatPilatesLevel(
  level: PatientIdentity["nivelPilates"],
) {
  switch (level) {
    case "PRINCIPIANTE":
      return "Principiante";
    case "MEDIO":
      return "Medio avanzado";
    case "AVANZADO":
      return "Avanzado";
    default:
      return "Sin nivel asignado";
  }
}

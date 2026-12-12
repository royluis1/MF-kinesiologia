import Link from "next/link";
import { z } from "zod";
import PilatesCsvButton from "@/components/PilatesCsvButton";
import ReservationActions from "@/components/ReservationActions";
import StaffReservationForm from "@/components/StaffReservationForm";
import { getPrismaClient } from "@/lib/prisma";
import {
  buildKinesiologyCalendar,
  buildStaffBookingCategories,
  formatAdminReservationState,
  type AdminCalendarReservation,
} from "@/lib/admin-calendar";
import {
  addDays,
  dayOfWeek,
  localDateKey,
  localDateTimeToInstant,
  localTime,
  isWeekOpen,
  startOfWeek,
  timeFromMinutes,
  timeToMinutes,
  DEFAULT_TIME_ZONE,
  type BookingArea,
  type BookingDay,
  type DateKey,
  type PilatesLevel,
  type ReservationState,
  type WeeklySchedule,
} from "@/lib/reservations/domain";
import styles from "../admin.module.css";

type SearchParams = {
  area?: string | string[];
  vista?: string | string[];
  fecha?: string | string[];
  nivel?: string | string[];
  busqueda?: string | string[];
  pacienteId?: string | string[];
  resultado?: string | string[];
};

const levels: { value: PilatesLevel; label: string }[] = [
  { value: "PRINCIPIANTE", label: "Principiante" },
  { value: "MEDIO", label: "Medio avanzado" },
  { value: "AVANZADO", label: "Avanzado" },
];

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function normalizeDate(value: string | undefined, now: Date, zone: string) {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value) {
      return value;
    }
  }
  return localDateKey(now, zone);
}

function dateList(weekStart: DateKey) {
  return Array.from({ length: 6 }, (_, index) => addDays(weekStart, index));
}

function formatDay(date: DateKey) {
  return new Date(`${date}T12:00:00.000Z`).toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function prismaTime(value: Date) {
  return `${String(value.getUTCHours()).padStart(2, "0")}:${String(
    value.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

function buildPilatesRows(
  weekStart: DateKey,
  schedules: WeeklySchedule[],
  reservations: AdminCalendarReservation[],
  level: PilatesLevel,
  timeZone: string,
) {
  const dates = dateList(weekStart);
  const startTimes = new Set<string>();

  for (const date of dates) {
    const day = dayOfWeek(date);
    for (const schedule of schedules) {
      if (
        schedule.area !== "PILATES" ||
        schedule.dia !== day ||
        schedule.nivel !== level
      ) {
        continue;
      }
      const start = timeToMinutes(schedule.horaInicio);
      const end = timeToMinutes(schedule.horaFin);
      for (let minute = start; minute + 60 <= end; minute += 60) {
        startTimes.add(timeFromMinutes(minute));
      }
    }
  }

  const rows = [...startTimes]
    .sort((left, right) => left.localeCompare(right))
    .map((time) => ({
      time,
      cells: dates.map((date) => {
        const day = dayOfWeek(date);
        const hasSchedule = schedules.some((schedule) => {
          const scheduleStart = timeToMinutes(schedule.horaInicio);
          const scheduleEnd = timeToMinutes(schedule.horaFin);
          const minute = timeToMinutes(time);
          return (
            schedule.area === "PILATES" &&
            schedule.dia === day &&
            schedule.nivel === level &&
            minute >= scheduleStart &&
            minute + 60 <= scheduleEnd
          );
        });
        if (!hasSchedule) return null;

        return reservations.filter(
          (reservation) =>
            reservation.area === "PILATES" &&
            reservation.nivelPilates === level &&
            ![
              "CANCELADA_PACIENTE",
              "CANCELADA_PERSONAL",
              "CANCELADA_CENTRO",
            ].includes(reservation.estado) &&
            localDateKey(reservation.fechaHoraInicio, timeZone) === date &&
            localTime(reservation.fechaHoraInicio, timeZone) === time,
        );
      }),
    }));

  return { dates, rows };
}

function reservationOptions(
  weekStart: DateKey,
  reservation: AdminCalendarReservation,
  schedules: WeeklySchedule[],
  categories: Parameters<typeof buildStaffBookingCategories>[3],
  zone: string,
  now: Date,
) {
  const category = categories.find(
    (item) => item.id === reservation.categoriaId,
  );
  if (!category) return [];
  const options = buildStaffBookingCategories(
    weekStart,
    reservation.area,
    schedules,
    [category],
    reservation.nivelPilates,
    zone,
  ).flatMap((item) => item.options);

  return options
    .filter((option) => option.fechaHoraInicio !== reservation.fechaHoraInicio.toISOString())
    .filter((option) => new Date(option.fechaHoraInicio).getTime() > now.getTime());
}

export default async function CalendarSection({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const requestedArea = firstParam(params.area);
  const area: BookingArea =
    requestedArea === "PILATES" ? "PILATES" : "KINESIOLOGIA";
  const requestedView = firstParam(params.vista);
  const view = requestedView === "semana" ? "semana" : "dia";
  const requestedLevel = firstParam(params.nivel);
  const level: PilatesLevel =
    levels.find((item) => item.value === requestedLevel)?.value ??
    "PRINCIPIANTE";
  const query = firstParam(params.busqueda)?.trim().slice(0, 120) ?? "";
  const requestedPatientId = firstParam(params.pacienteId);
  const patientId = z.string().uuid().safeParse(requestedPatientId).success
    ? requestedPatientId
    : undefined;
  const prisma = getPrismaClient();
  const configuration = await prisma.configuracion.findUnique({
    where: { id: 1 },
    include: { cuposTemporada: true },
  });
  const now = new Date();
  const zone = configuration?.zonaHoraria ?? DEFAULT_TIME_ZONE;
  const selectedDate = normalizeDate(firstParam(params.fecha), now, zone);
  const weekStart = startOfWeek(selectedDate);

  if (!configuration) {
    return (
      <section className={styles.stack}>
        <h1 className={styles.title}>Calendarios</h1>
        <p className={styles.muted}>
          Falta cargar la configuración de turnos para mostrar la agenda.
        </p>
      </section>
    );
  }

  const startInstant = localDateTimeToInstant(weekStart, "00:00", zone);
  const endInstant = localDateTimeToInstant(addDays(weekStart, 7), "00:00", zone);
  const weekCanBook = isWeekOpen(weekStart, now, {
    zonaHoraria: zone,
    horaAperturaSemana: configuration.horaAperturaSemana
      ? prismaTime(configuration.horaAperturaSemana)
      : null,
  });
  const [scheduleRows, categoryRows, reservationRows, patients, patient] =
    await Promise.all([
      prisma.horarioSemanal.findMany({
        where: { area },
        orderBy: [{ dia: "asc" }, { horaInicio: "asc" }],
      }),
      prisma.categoria.findMany({
        where: { area, activa: true },
        orderBy: { nombre: "asc" },
      }),
      prisma.reserva.findMany({
        where: {
          area,
          fechaHoraInicio: { gte: startInstant, lt: endInstant },
        },
        include: {
          categoria: { select: { nombre: true, usaCamilla: true } },
          usuario: {
            select: {
              nombre: true,
              celular: true,
              perfilPaciente: { select: { nivelPilates: true } },
            },
          },
        },
        orderBy: { fechaHoraInicio: "asc" },
      }),
      query
        ? prisma.user.findMany({
            where: {
              rol: "PACIENTE",
              OR: [
                { nombre: { contains: query, mode: "insensitive" } },
                { celular: { contains: query } },
                { email: { contains: query, mode: "insensitive" } },
              ],
            },
            select: {
              id: true,
              nombre: true,
              celular: true,
              email: true,
              perfilPaciente: { select: { nivelPilates: true } },
            },
            take: 30,
            orderBy: { nombre: "asc" },
          })
        : Promise.resolve([]),
      patientId
        ? prisma.user.findFirst({
            where: { id: patientId, rol: "PACIENTE", activo: true },
            select: {
              id: true,
              nombre: true,
              perfilPaciente: { select: { nivelPilates: true } },
            },
          })
        : Promise.resolve(null),
    ]);

  const schedules: WeeklySchedule[] = scheduleRows.map((schedule) => ({
    area: schedule.area,
    dia: schedule.dia as BookingDay,
    horaInicio: prismaTime(schedule.horaInicio),
    horaFin: prismaTime(schedule.horaFin),
    nivel: schedule.nivel,
  }));
  const categories = categoryRows.map((category) => ({
    id: category.id,
    nombre: category.nombre,
    area: category.area,
    usaCamilla: category.usaCamilla,
    duracionBloques: category.duracionBloques,
    activa: category.activa,
  }));
  const reservations: AdminCalendarReservation[] = reservationRows.map(
    (reservation) => ({
      id: reservation.id,
      userId: reservation.userId,
      area: reservation.area,
      categoriaId: reservation.categoriaId,
      fechaHoraInicio: reservation.fechaHoraInicio,
      bloques: reservation.bloques,
      estado: reservation.estado as ReservationState,
      usaCamilla: reservation.categoria.usaCamilla,
      nivelPilates:
        reservation.nivelPilates ??
        reservation.usuario.perfilPaciente?.nivelPilates ??
        null,
      nombre: reservation.usuario.nombre ?? "Paciente",
      celular: reservation.usuario.celular,
      categoria: reservation.categoria.nombre,
    }),
  );

  const slots = buildKinesiologyCalendar(
    weekStart,
    schedules,
    reservations,
    {
      zonaHoraria: zone,
      cupoTotalBloque: configuration.cupoTotalBloque,
      camillas: configuration.camillas,
      cuposTemporada: configuration.cuposTemporada.map((range) => ({
        desde: range.desde.toISOString().slice(0, 10),
        hasta: range.hasta.toISOString().slice(0, 10),
        cupoTotalBloque: range.cupoTotalBloque,
      })),
    },
  );
  const visibleSlots =
    view === "dia" ? slots.filter((slot) => slot.fecha === selectedDate) : slots;
  const bookingOptions =
    patient && patientId && weekCanBook
      ? buildStaffBookingCategories(
          weekStart,
          area,
          schedules,
          categories,
          patient.perfilPaciente?.nivelPilates ?? null,
          zone,
        )
          .map((category) => ({
            ...category,
            options: category.options.filter(
              (option) => new Date(option.fechaHoraInicio).getTime() > now.getTime(),
            ),
          }))
      : [];
  const search = new URLSearchParams({
    area,
    vista: view,
    fecha: selectedDate,
    nivel: level,
  });
  if (query) search.set("busqueda", query);
  if (patientId) search.set("pacienteId", patientId);
  const returnTo = `/admin/calendarios?${search.toString()}`;
  const flash = firstParam(params.resultado);

  return (
    <section className={styles.stack}>
      <header>
        <p className={styles.eyebrow}>Administración</p>
        <h1 className={styles.title}>Calendarios</h1>
      </header>

      {flash === "reprogramado" ? (
        <p className={styles.successMessage} role="status">
          Turno reprogramado dentro de la misma semana.
        </p>
      ) : null}

      <nav aria-label="Área" className={styles.tabRow}>
        <Link
          aria-current={area === "KINESIOLOGIA" ? "page" : undefined}
          href={`/admin/calendarios?area=KINESIOLOGIA&vista=${view}&fecha=${selectedDate}`}
        >
          Kinesiología
        </Link>
        <Link
          aria-current={area === "PILATES" ? "page" : undefined}
          href={`/admin/calendarios?area=PILATES&vista=semana&fecha=${selectedDate}&nivel=${level}`}
        >
          Pilates
        </Link>
      </nav>

      {area === "PILATES" ? (
        <nav aria-label="Nivel de Pilates" className={styles.tabRow}>
          {levels.map((item) => (
            <Link
              aria-current={level === item.value ? "page" : undefined}
              href={`/admin/calendarios?area=PILATES&vista=semana&fecha=${selectedDate}&nivel=${item.value}`}
              key={item.value}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : (
        <nav aria-label="Vista de agenda" className={styles.tabRow}>
          <Link
            aria-current={view === "dia" ? "page" : undefined}
            href={`/admin/calendarios?area=KINESIOLOGIA&vista=dia&fecha=${selectedDate}`}
          >
            Día
          </Link>
          <Link
            aria-current={view === "semana" ? "page" : undefined}
            href={`/admin/calendarios?area=KINESIOLOGIA&vista=semana&fecha=${selectedDate}`}
          >
            Semana
          </Link>
        </nav>
      )}

      <form className={styles.card} method="get">
        <input name="area" type="hidden" value={area} />
        <input name="vista" type="hidden" value={area === "PILATES" ? "semana" : view} />
        <input name="nivel" type="hidden" value={level} />
        <label className={styles.field}>
          Fecha de referencia
          <input defaultValue={selectedDate} name="fecha" type="date" />
        </label>
        <button className={styles.secondaryButton} type="submit">
          Mostrar
        </button>
      </form>

      <form className={styles.card} method="get">
        <input name="area" type="hidden" value={area} />
        <input name="vista" type="hidden" value={area === "PILATES" ? "semana" : view} />
        <input name="fecha" type="hidden" value={selectedDate} />
        <input name="nivel" type="hidden" value={level} />
        <h2>Buscar paciente para anotar</h2>
        <div className={styles.searchRow}>
          <label className={styles.field}>
            Nombre, celular o correo
            <input
              defaultValue={query}
              maxLength={120}
              name="busqueda"
              type="search"
            />
          </label>
          <button className={styles.secondaryButton} type="submit">
            Buscar
          </button>
        </div>
      </form>

      {query ? (
        <div className={styles.card}>
          <h2>Resultados de búsqueda</h2>
          {patients.length ? (
            <ul className={styles.patientResults}>
              {patients.map((result) => (
                <li className={styles.patientResult} key={result.id}>
                  <div>
                    <strong>{result.nombre ?? "Paciente"}</strong>
                    <p className={styles.muted}>
                      {result.celular ?? "Sin celular"} ·{" "}
                      {result.email ?? "Sin cuenta web"}
                      {area === "PILATES"
                        ? ` · Nivel: ${result.perfilPaciente?.nivelPilates ?? "sin asignar"}`
                        : ""}
                    </p>
                  </div>
                  <Link
                    href={`/admin/calendarios?area=${area}&vista=${view}&fecha=${selectedDate}&nivel=${level}&busqueda=${encodeURIComponent(
                      query,
                    )}&pacienteId=${result.id}`}
                  >
                    Seleccionar
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>No encontramos pacientes con esos datos.</p>
          )}
        </div>
      ) : null}

      {patient ? (
        <div className={styles.card}>
          <div className={styles.patientResult}>
            <div>
              <strong>Paciente seleccionado: {patient.nombre ?? "Paciente"}</strong>
              {area === "PILATES" ? (
                <p className={styles.muted}>
                  Nivel: {patient.perfilPaciente?.nivelPilates ?? "sin asignar"}
                </p>
              ) : null}
            </div>
            <Link href={`/admin/calendarios?area=${area}&vista=${view}&fecha=${selectedDate}&nivel=${level}`}>
              Quitar selección
            </Link>
          </div>
          {!weekCanBook ? (
            <p className={styles.muted}>
              Esta semana todavía no está habilitada para crear o reprogramar
              turnos.
            </p>
          ) : bookingOptions.some((category) => category.options.length) ? (
            <StaffReservationForm
              categories={bookingOptions}
              patientId={patient.id}
              patientName={patient.nombre ?? "Paciente"}
            />
          ) : (
            <p className={styles.muted}>
              {area === "PILATES" && !patient.perfilPaciente?.nivelPilates
                ? "No se puede anotar en Pilates hasta que el equipo asigne un nivel."
                : "No hay categorías y horarios configurados para esta área. No se puede guardar el turno."}
            </p>
          )}
        </div>
      ) : patientId ? (
        <p className={styles.muted}>
          No encontramos un paciente activo con esa ficha.
        </p>
      ) : null}

      {area === "KINESIOLOGIA" ? (
        <>
          <div>
            <h2>
              {view === "dia" ? formatDay(selectedDate) : `Semana del ${formatDay(weekStart)}`}
            </h2>
            <p className={styles.muted}>
              Los cupos se muestran por bloque de 30 minutos. Las categorías
              cuya duración o uso de camilla no fue confirmado no se ofrecen
              para crear turnos.
            </p>
          </div>
          {visibleSlots.length ? (
            <div className={styles.calendarGrid}>
              {visibleSlots.map((slot) => (
                <details
                  className={styles.calendarCard}
                  key={`${slot.fecha}-${slot.inicio}`}
                >
                  <summary>
                    <time>{slot.inicio}</time>
                    <span className={styles.statusPill}>
                      {slot.reservados}/{slot.cupoTotal} lugares
                    </span>
                  </summary>
                  <p className={styles.muted}>
                    Lugares libres: {Math.max(0, slot.cupoTotal - slot.reservados)}
                    {" · "}Camillas: {Math.max(0, slot.camillas - slot.camillasOcupadas)}
                    {" libres de "}{slot.camillas}
                  </p>
                  {slot.reservas.length ? (
                    <ul className={styles.calendarNames}>
                      {slot.reservas.map((reservation) => (
                        <li className={styles.calendarPerson} key={reservation.id}>
                          <div>
                            <strong>{reservation.nombre}</strong>
                            <p className={styles.muted}>
                              {reservation.categoria} ·{" "}
                              {reservation.celular ?? "Sin celular"} ·{" "}
                              {formatAdminReservationState(reservation.estado)}
                            </p>
                          </div>
                          <ReservationActions
                            reservationId={reservation.id}
                            returnTo={returnTo}
                            rescheduleOptions={reservationOptions(
                              weekStart,
                              reservation,
                              schedules,
                              categories,
                              zone,
                              now,
                            )}
                            state={reservation.estado}
                          />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={styles.muted}>Todavía no hay pacientes anotados.</p>
                  )}
                </details>
              ))}
            </div>
          ) : (
            <p className={styles.muted}>
              No hay horarios de Kinesiología cargados para esta fecha.
            </p>
          )}
        </>
      ) : (
        <PilatesPlanilla
          level={level}
          reservations={reservations}
          schedules={schedules}
          weekStart={weekStart}
          timeZone={zone}
        />
      )}
    </section>
  );
}

function PilatesPlanilla({
  level,
  reservations,
  schedules,
  weekStart,
  timeZone,
}: {
  level: PilatesLevel;
  reservations: AdminCalendarReservation[];
  schedules: WeeklySchedule[];
  weekStart: DateKey;
  timeZone: string;
}) {
  const { dates, rows } = buildPilatesRows(
    weekStart,
    schedules,
    reservations,
    level,
    timeZone,
  );
  const levelName = levels.find((item) => item.value === level)?.label ?? level;
  const headers = ["Horario", ...dates.map(formatDay)];
  const csvRows = rows.map((row) => [
    row.time,
    ...row.cells.map((cell) =>
      cell
        ? cell
            .map(
              (reservation) =>
                `${reservation.nombre} (${formatAdminReservationState(reservation.estado)})`,
            )
            .join(", ")
        : "",
    ),
  ]);
  const categoryRows = schedules.filter(
    (schedule) => schedule.area === "PILATES" && schedule.nivel === level,
  );

  return (
    <section className={styles.stack}>
      <header>
        <h2>Planilla de Pilates · {levelName}</h2>
        <p className={styles.muted}>
          Semana del {weekStart} al {addDays(weekStart, 5)}
        </p>
      </header>
      <PilatesCsvButton
        filename={`pilates-${level.toLowerCase()}-${weekStart}.csv`}
        headers={headers}
        rows={csvRows}
      />
      {categoryRows.length ? (
        <div className={styles.tableWrap} role="region" aria-label="Planilla semanal de Pilates" tabIndex={0}>
          <table className={styles.sheet}>
            <thead>
              <tr>
                <th scope="col">Horario</th>
                {dates.map((date) => (
                  <th scope="col" key={date}>{formatDay(date)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.time}>
                  <th scope="row">{row.time}</th>
                  {row.cells.map((cell, index) => (
                    <td className={!cell ? styles.sheetCellEmpty : ""} key={dates[index]}>
                      {cell?.length ? (
                        <ul>
                          {cell.map((reservation) => (
                            <li key={reservation.id}>
                              {reservation.nombre} ·{" "}
                              {formatAdminReservationState(reservation.estado)}
                            </li>
                          ))}
                        </ul>
                      ) : cell ? (
                        "—"
                      ) : (
                        <span aria-label="Sin turno programado">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.muted}>
          No hay horarios de Pilates configurados para este nivel.
        </p>
      )}
    </section>
  );
}

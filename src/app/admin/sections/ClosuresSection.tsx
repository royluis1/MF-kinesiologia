import { z } from "zod";
import {
  buildStaffBookingCategories,
} from "@/lib/admin-calendar";
import { addDays, localDateKey, localDateTimeToInstant, startOfWeek, DEFAULT_TIME_ZONE, type BookingDay, type BookingArea, type PilatesLevel, type WeeklySchedule } from "@/lib/reservations/domain";
import { getPrismaClient } from "@/lib/prisma";
import { closeDateRangeAction, rebookClosedReservationAction } from "@/app/admin/owner-actions";
import styles from "../admin.module.css";

type SearchParams = {
  preview?: string | string[];
  desde?: string | string[];
  hasta?: string | string[];
  motivo?: string | string[];
  cerrado?: string | string[];
  error?: string | string[];
  ok?: string | string[];
  reprogramado?: string | string[];
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function dateOnly(value: Date) {
  return value.toISOString().slice(0, 10);
}

function validDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function timeOnly(value: Date) {
  return `${String(value.getUTCHours()).padStart(2, "0")}:${String(
    value.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

function formatDate(value: Date, zone: string) {
  return value.toLocaleString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: zone,
  });
}

function normalizeLevel(value: string | null): PilatesLevel | null {
  return value === "PRINCIPIANTE" || value === "MEDIO" || value === "AVANZADO"
    ? value
    : null;
}

export default async function ClosuresSection({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const desde = first(params.desde) ?? "";
  const hasta = first(params.hasta) ?? desde;
  const motivo = first(params.motivo) ?? "";
  const previewRequested = first(params.preview) === "1";
  const cerradoId = first(params.cerrado);
  const prisma = getPrismaClient();
  const configuration = await prisma.configuracion.findUnique({
    where: { id: 1 },
    select: { zonaHoraria: true },
  });
  const zone = configuration?.zonaHoraria ?? DEFAULT_TIME_ZONE;
  const validRange = z
    .object({
      desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      hasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    })
    .safeParse({ desde, hasta });
  const dateRangeValid =
    validRange.success &&
    validDateKey(desde) &&
    validDateKey(hasta) &&
    desde <= hasta;

  const [history, previewReservations, overlap, closure] = await Promise.all([
    prisma.diaSinActividad.findMany({
      orderBy: { fechaDesde: "desc" },
      take: 30,
    }),
    previewRequested && dateRangeValid
      ? prisma.reserva.findMany({
          where: {
            estado: "RESERVADA",
            fechaHoraInicio: {
              gte: localDateTimeToInstant(desde, "00:00", zone),
              lt: localDateTimeToInstant(addDays(hasta, 1), "00:00", zone),
            },
          },
          include: {
            usuario: { select: { nombre: true, celular: true } },
            categoria: { select: { nombre: true } },
          },
          orderBy: { fechaHoraInicio: "asc" },
        })
      : Promise.resolve([]),
    previewRequested && dateRangeValid
      ? prisma.diaSinActividad.findFirst({
          where: {
            fechaDesde: { lte: new Date(`${hasta}T00:00:00.000Z`) },
            OR: [
              {
                fechaHasta: null,
                fechaDesde: { gte: new Date(`${desde}T00:00:00.000Z`) },
              },
              { fechaHasta: { gte: new Date(`${desde}T00:00:00.000Z`) } },
            ],
          },
          select: { id: true },
        })
      : Promise.resolve(null),
    cerradoId && z.string().uuid().safeParse(cerradoId).success
      ? prisma.diaSinActividad.findUnique({
          where: { id: cerradoId },
          include: {
            reservasCierre: {
              include: {
                reserva: {
                  include: {
                    usuario: {
                      select: {
                        nombre: true,
                        celular: true,
                        perfilPaciente: { select: { nivelPilates: true } },
                      },
                    },
                    categoria: {
                      select: {
                        id: true,
                        nombre: true,
                        area: true,
                        usaCamilla: true,
                        duracionBloques: true,
                        activa: true,
                      },
                    },
                  },
                },
              },
            },
          },
        })
      : Promise.resolve(null),
  ]);
  let schedulesRows: Awaited<ReturnType<typeof prisma.horarioSemanal.findMany>> = [];
  let closures: { fechaDesde: Date; fechaHasta: Date | null }[] = [];
  if (closure) {
    [schedulesRows, closures] = await Promise.all([
      prisma.horarioSemanal.findMany(),
      prisma.diaSinActividad.findMany({
        select: { fechaDesde: true, fechaHasta: true },
      }),
    ]);
  }
  const schedules: WeeklySchedule[] = schedulesRows.map((schedule) => ({
    area: schedule.area,
    dia: schedule.dia as BookingDay,
    horaInicio: timeOnly(schedule.horaInicio),
    horaFin: timeOnly(schedule.horaFin),
    nivel: schedule.nivel,
  }));
  const now = new Date();

  return (
    <section className={styles.stack}>
      <header>
        <p className={styles.eyebrow}>Solo para el dueño</p>
        <h1 className={styles.title}>Feriados y días sin actividad</h1>
        <p className={styles.muted}>
          Revisá los turnos afectados antes de confirmar. Al cerrar, se devuelve
          automáticamente la clase y cada turno queda disponible para
          reprogramarse en su semana original.
        </p>
      </header>

      {first(params.error) ? (
        <p className={styles.errorMessage} role="alert">{first(params.error)}</p>
      ) : null}
      {first(params.ok) ? (
        <p className={styles.successMessage} role="status">{first(params.ok)}</p>
      ) : null}
      {first(params.reprogramado) ? (
        <p className={styles.successMessage} role="status">
          Turno reprogramado. La clase vuelve a descontarse en el nuevo horario.
        </p>
      ) : null}

      <form className={styles.card} method="get">
        <h2>Marcar un día o rango</h2>
        <div className={styles.formRow}>
          <label className={styles.field}>
            Desde
            <input defaultValue={desde} name="desde" required type="date" />
          </label>
          <label className={styles.field}>
            Hasta
            <input defaultValue={hasta} name="hasta" required type="date" />
          </label>
        </div>
        <label className={styles.field}>
          Motivo
          <input defaultValue={motivo} maxLength={240} name="motivo" required />
        </label>
        <input name="preview" type="hidden" value="1" />
        <button className={styles.primaryButton} type="submit">
          Revisar turnos afectados
        </button>
      </form>

      {previewRequested ? (
        <section className={styles.card}>
          <h2>Vista previa del cierre</h2>
          {!dateRangeValid ? (
            <p className={styles.errorMessage}>Ingresá un rango de fechas válido.</p>
          ) : overlap ? (
            <p className={styles.errorMessage}>
              El rango se superpone con días ya marcados sin actividad.
            </p>
          ) : (
            <>
              <p>
                {desde} a {hasta} · {motivo || "Motivo pendiente"}
              </p>
              <p className={styles.muted}>
                Turnos activos afectados: {previewReservations.length}
              </p>
              {previewReservations.length ? (
                <ul className={styles.patientResults}>
                  {previewReservations.map((reservation) => (
                    <li className={styles.patientResult} key={reservation.id}>
                      <div>
                        <strong>{reservation.usuario.nombre ?? "Paciente"}</strong>
                        <p className={styles.muted}>
                          {reservation.area === "KINESIOLOGIA"
                            ? "Kinesiología"
                            : "Pilates"}{" "}
                          · {reservation.categoria.nombre} ·{" "}
                          {formatDate(reservation.fechaHoraInicio, zone)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
              <form action={closeDateRangeAction}>
                <input name="desde" type="hidden" value={desde} />
                <input name="hasta" type="hidden" value={hasta} />
                <input name="motivo" type="hidden" value={motivo} />
                <button className={styles.primaryButton} type="submit">
                  Confirmar cierre y devolver las clases
                </button>
              </form>
            </>
          )}
        </section>
      ) : null}

      {closure ? (
        <section className={styles.card}>
          <h2>
            Cierre confirmado: {dateOnly(closure.fechaDesde)}
            {closure.fechaHasta
              ? ` a ${dateOnly(closure.fechaHasta)}`
              : ""}
          </h2>
          <p>{closure.motivo}</p>
          {closure.reservasCierre.length ? (
            <ul className={styles.patientResults}>
              {closure.reservasCierre.map((link) => {
                const reservation = link.reserva;
                const originalDate = localDateKey(reservation.fechaHoraInicio, zone);
                const weekStart = startOfWeek(originalDate);
                const category = {
                  id: reservation.categoria.id,
                  nombre: reservation.categoria.nombre,
                  area: reservation.categoria.area as BookingArea,
                  usaCamilla: reservation.categoria.usaCamilla,
                  duracionBloques: reservation.categoria.duracionBloques,
                  activa: true,
                };
                const level = normalizeLevel(
                  reservation.nivelPilates ??
                    reservation.usuario.perfilPaciente?.nivelPilates ??
                    null,
                );
                const options = buildStaffBookingCategories(
                  weekStart,
                  category.area,
                  schedules.filter((item) => item.area === category.area),
                  [category],
                  level,
                  zone,
                ).flatMap((item) => item.options).filter((option) => {
                  const optionDate = localDateKey(
                    new Date(option.fechaHoraInicio),
                    zone,
                  );
                  const dateIsClosed = closures.some((item) => {
                    const from = dateOnly(item.fechaDesde);
                    const through = item.fechaHasta
                      ? dateOnly(item.fechaHasta)
                      : from;
                    return optionDate >= from && optionDate <= through;
                  });
                  return (
                    !dateIsClosed &&
                    option.fechaHoraInicio !== reservation.fechaHoraInicio.toISOString() &&
                    new Date(option.fechaHoraInicio).getTime() > now.getTime()
                  );
                });
                return (
                  <li className={styles.patientResult} key={link.id}>
                    <div>
                      <strong>{reservation.usuario.nombre ?? "Paciente"}</strong>
                      <p className={styles.muted}>
                        {reservation.categoria.nombre} ·{" "}
                        {formatDate(reservation.fechaHoraInicio, zone)} ·{" "}
                        {link.reprogramadaEn
                          ? "Reprogramado"
                          : "Clase devuelta"}
                      </p>
                    </div>
                    {!link.reprogramadaEn ? (
                      options.length ? (
                        <form
                          action={rebookClosedReservationAction}
                          className={styles.inlineForm}
                        >
                          <input name="cierreId" type="hidden" value={closure.id} />
                          <input
                            name="reservaId"
                            type="hidden"
                            value={reservation.id}
                          />
                          <label className={styles.visuallyHidden} htmlFor={`rebook-${link.id}`}>
                            Nuevo horario para {reservation.usuario.nombre ?? "Paciente"}
                          </label>
                          <select id={`rebook-${link.id}`} name="inicio" required>
                            {options.map((option) => (
                              <option
                                key={option.fechaHoraInicio}
                                value={option.fechaHoraInicio}
                              >
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <button className={styles.secondaryButton} type="submit">
                            Reprogramar
                          </button>
                        </form>
                      ) : (
                        <p className={styles.muted}>
                          No hay otros horarios configurados esta semana.
                        </p>
                      )
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.muted}>No había turnos activos en este rango.</p>
          )}
        </section>
      ) : null}

      <section className={styles.card}>
        <h2>Días sin actividad cargados</h2>
        {history.length ? (
          <ul className={styles.patientResults}>
            {history.map((item) => (
              <li className={styles.patientResult} key={item.id}>
                <div>
                  <strong>
                    {dateOnly(item.fechaDesde)}
                    {item.fechaHasta
                      ? ` a ${dateOnly(item.fechaHasta)}`
                      : ""}
                  </strong>
                  <p className={styles.muted}>{item.motivo}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.muted}>No hay cierres cargados.</p>
        )}
      </section>
    </section>
  );
}

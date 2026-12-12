import ReservationActions from "@/components/ReservationActions";
import { getPrismaClient } from "@/lib/prisma";
import {
  addDays,
  localDateKey,
  localDateTimeToInstant,
  startOfWeek,
  DEFAULT_TIME_ZONE,
  type ReservationState,
} from "@/lib/reservations/domain";
import styles from "../admin.module.css";

function formatReservationDate(value: Date, timeZone: string) {
  return value.toLocaleString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
}

function formatLevel(level: string | null) {
  switch (level) {
    case "PRINCIPIANTE":
      return "Principiante";
    case "MEDIO":
      return "Medio avanzado";
    case "AVANZADO":
      return "Avanzado";
    default:
      return null;
  }
}

export default async function AttendanceSection() {
  const prisma = getPrismaClient();
  const configuration = await prisma.configuracion.findUnique({
    where: { id: 1 },
    select: { zonaHoraria: true },
  });
  const zone = configuration?.zonaHoraria ?? DEFAULT_TIME_ZONE;
  const weekStart = startOfWeek(localDateKey(new Date(), zone));
  const reservations = await prisma.reserva.findMany({
    where: {
      fechaHoraInicio: {
        gte: localDateTimeToInstant(weekStart, "00:00", zone),
        lt: localDateTimeToInstant(addDays(weekStart, 7), "00:00", zone),
      },
    },
    include: {
      usuario: {
        select: {
          nombre: true,
          celular: true,
          perfilPaciente: { select: { nivelPilates: true } },
        },
      },
      categoria: { select: { nombre: true } },
    },
    orderBy: [{ fechaHoraInicio: "asc" }, { area: "asc" }],
  });

  return (
    <section className={styles.stack}>
      <header>
        <p className={styles.eyebrow}>Administración</p>
        <h1 className={styles.title}>Asistencia de esta semana</h1>
        <p className={styles.muted}>
          Semana del{" "}
          {new Date(`${weekStart}T12:00:00.000Z`).toLocaleDateString("es-AR", {
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          })}
          . Marcá si cada persona asistió o faltó.
        </p>
      </header>

      {reservations.length ? (
        <ul className={styles.calendarGrid}>
          {reservations.map((reservation) => {
            const level = formatLevel(
              reservation.nivelPilates ??
                reservation.usuario.perfilPaciente?.nivelPilates ??
                null,
            );
            return (
              <li className={styles.calendarCard} key={reservation.id}>
                <div className={styles.patientResult}>
                  <div>
                    <strong>
                      {reservation.usuario.nombre ?? "Paciente"} ·{" "}
                      {reservation.area === "KINESIOLOGIA"
                        ? "Kinesiología"
                        : "Pilates"}
                    </strong>
                    <p className={styles.muted}>
                      {formatReservationDate(reservation.fechaHoraInicio, zone)}
                      {" · "}
                      {reservation.categoria.nombre}
                      {level ? ` · ${level}` : ""}
                      {" · "}
                      {reservation.usuario.celular ?? "Sin celular"}
                    </p>
                    <p className={styles.muted}>
                      Estado:{" "}
                      {reservation.estado === "RESERVADA"
                        ? "Pendiente"
                        : reservation.estado === "ASISTIO"
                          ? "Asistió"
                          : reservation.estado === "AUSENTE"
                            ? "Faltó"
                            : reservation.estado === "CANCELADA_CENTRO"
                              ? "Canceló el centro"
                              : reservation.estado === "CANCELADA_PERSONAL"
                                ? "Canceló el personal"
                                : "Canceló el paciente"}
                    </p>
                  </div>
                </div>
                <ReservationActions
                  reservationId={reservation.id}
                  rescheduleOptions={[]}
                  returnTo="/admin/asistencia"
                  state={reservation.estado as ReservationState}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={styles.card}>
          <p className={styles.muted}>
            No hay turnos reservados para esta semana.
          </p>
        </div>
      )}
    </section>
  );
}

import Link from "next/link";
import CancelReservationButton from "@/components/CancelReservationButton";
import PatientNavigation from "@/components/PatientNavigation";
import { requirePatient } from "@/lib/patient-auth";
import {
  formatArea,
  formatReservationDate,
} from "@/lib/patient-booking-view";
import { getPrismaClient } from "@/lib/prisma";
import { whatsappHref } from "@/lib/whatsapp";
import styles from "@/app/patient.module.css";

export default async function MyReservationsPage() {
  const patient = await requirePatient("/mis-turnos");
  const now = new Date();
  const prisma = getPrismaClient();
  const [reservations, configuration] = await Promise.all([
    prisma.reserva.findMany({
      where: {
        userId: patient.id,
        estado: "RESERVADA",
        fechaHoraInicio: { gte: now },
      },
      include: { categoria: { select: { nombre: true } } },
      orderBy: { fechaHoraInicio: "asc" },
    }),
    prisma.configuracion.findUnique({
      where: { id: 1 },
      select: { horasLimiteCancelacion: true },
    }),
  ]);

  return (
    <>
      <PatientNavigation nombre={patient.nombre} />
      <main className={styles.page}>
        <div className={styles.content}>
          <header className={styles.heading}>
            <p className={styles.eyebrow}>Tu agenda</p>
            <h1 className={styles.title}>Mis turnos</h1>
          </header>

          {configuration ? (
            reservations.length ? (
              <ul className={styles.turnList}>
                {reservations.map((reservation) => {
                  const cancelAt = new Date(
                    reservation.fechaHoraInicio.getTime() -
                      configuration.horasLimiteCancelacion * 60 * 60 * 1000,
                  );
                  const canCancel = now < cancelAt;
                  return (
                    <li className={styles.card} key={reservation.id}>
                      <div>
                        <span className={styles.pill}>
                          {formatArea(reservation.area)}
                        </span>
                        <h2>{reservation.categoria.nombre}</h2>
                        <p className={styles.muted}>
                          {formatReservationDate(reservation.fechaHoraInicio)}
                        </p>
                      </div>
                      {canCancel ? (
                        <CancelReservationButton
                          reservationId={reservation.id}
                        />
                      ) : (
                        <div className={styles.formStack}>
                          <button
                            className={styles.secondaryButton}
                            disabled
                            type="button"
                          >
                            Cancelación fuera de plazo
                          </button>
                          <p className={styles.muted}>
                            El plazo para cancelar terminó el{" "}
                            {formatReservationDate(cancelAt)}. Si necesitás
                            ayuda,{" "}
                            <a href={whatsappHref()}>
                              escribinos por WhatsApp
                            </a>
                            .
                          </p>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <section className={styles.card}>
                <h2>No tenés próximos turnos.</h2>
                <p className={styles.muted}>
                  Cuando reserves, tus turnos van a aparecer acá.
                </p>
                <div className={styles.dayList}>
                  <Link
                    className={styles.primaryButton}
                    href="/reservar/kinesiologia"
                  >
                    Reservar Kinesiología
                  </Link>
                  <Link
                    className={styles.secondaryButton}
                    href="/reservar/pilates"
                  >
                    Reservar Pilates
                  </Link>
                </div>
              </section>
            )
          ) : (
            <section className={styles.notice} role="status">
              No está cargada la configuración de cancelaciones. Consultá con
              secretaría antes de cancelar un turno.
            </section>
          )}
        </div>
      </main>
    </>
  );
}

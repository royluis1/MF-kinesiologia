import Link from "next/link";
import KinesiologyBooking from "@/components/KinesiologyBooking";
import PatientNavigation from "@/components/PatientNavigation";
import { requirePatient } from "@/lib/patient-auth";
import {
  formatWeekRange,
  getPatientReservationWeek,
} from "@/lib/patient-booking-view";
import { whatsappHref } from "@/lib/whatsapp";
import styles from "@/app/patient.module.css";

const whatsappUrl = whatsappHref(
  "Hola, quiero consultar por un pack de kinesiología.",
);

export default async function KinesiologyReservationPage({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string | string[] }>;
}) {
  const patient = await requirePatient("/reservar/kinesiologia");
  const params = await searchParams;
  const requestedWeek = Array.isArray(params.semana)
    ? params.semana[0]
    : params.semana;
  const data = await getPatientReservationWeek(
    "KINESIOLOGIA",
    patient,
    requestedWeek,
  );

  return (
    <>
      <PatientNavigation nombre={patient.nombre} />
      <main className={styles.page}>
        <div className={styles.content}>
          <header className={styles.heading}>
            <p className={styles.eyebrow}>Reservas</p>
            <h1 className={styles.title}>Kinesiología</h1>
            <p className={styles.muted}>
              Elegí una franja, después la categoría y confirmá tu turno.
            </p>
          </header>

          {data.kind === "missing-configuration" ? (
            <section className={styles.notice} role="status">
              Todavía no se cargó la configuración de turnos. Volvé a consultar
              más tarde.
            </section>
          ) : (
            <>
              {data.nextWeek ? (
                <nav aria-label="Semana de turnos" className={styles.dayList}>
                  {data.selectedWeek !== data.currentWeek ? (
                    <Link
                      className={styles.secondaryButton}
                      href={`/reservar/kinesiologia?semana=${data.currentWeek}`}
                    >
                      Ver semana actual
                    </Link>
                  ) : null}
                  {data.selectedWeek !== data.nextWeek ? (
                    <Link
                      className={styles.secondaryButton}
                      href={`/reservar/kinesiologia?semana=${data.nextWeek}`}
                    >
                      Ver semana siguiente
                    </Link>
                  ) : null}
                </nav>
              ) : null}

              <p className={styles.muted}>
                {formatWeekRange(data.selectedWeek)}
              </p>

              {!data.balances
                .find((balance) => balance.area === "KINESIOLOGIA")
                ?.packs.some(
                  (pack) => !pack.vencido && pack.clasesRestantes > 0,
                ) ? (
                <section className={styles.notice}>
                  <p>
                    Tu pack todavía no está activo, escribinos por WhatsApp.
                  </p>
                  <a className={styles.primaryButton} href={whatsappUrl}>
                    Consultar por WhatsApp
                  </a>
                </section>
              ) : null}

              {data.configurationError ? (
                <section className={styles.notice} role="status">
                  No podemos mostrar los turnos todavía:{" "}
                  {data.configurationError}
                </section>
              ) : (
                <KinesiologyBooking
                  slots={data.slots}
                  weekStart={data.selectedWeek}
                />
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}

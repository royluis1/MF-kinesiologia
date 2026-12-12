import Link from "next/link";
import PilatesBooking from "@/components/PilatesBooking";
import PatientNavigation from "@/components/PatientNavigation";
import { requirePatient } from "@/lib/patient-auth";
import {
  formatWeekRange,
  formatPilatesLevel,
  getPatientReservationWeek,
} from "@/lib/patient-booking-view";
import { whatsappHref } from "@/lib/whatsapp";
import styles from "@/app/patient.module.css";

const whatsappUrl = whatsappHref(
  "Hola, quiero consultar por Pilates.",
);

export default async function PilatesReservationPage({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string | string[] }>;
}) {
  const patient = await requirePatient("/reservar/pilates");
  const params = await searchParams;
  const requestedWeek = Array.isArray(params.semana)
    ? params.semana[0]
    : params.semana;
  const data = await getPatientReservationWeek(
    "PILATES",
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
            <h1 className={styles.title}>Pilates</h1>
            <p className={styles.muted}>
              {patient.nivelPilates
                ? `Tu nivel asignado: ${formatPilatesLevel(patient.nivelPilates)}.`
                : "Todavía no tenés un nivel de Pilates asignado."}
            </p>
          </header>

          {patient.nivelPilates === null ? (
            <section className={styles.notice}>
              <p>
                El equipo tiene que asignarte un nivel para mostrarte los
                horarios que te corresponden.
              </p>
              <a className={styles.primaryButton} href={whatsappUrl}>
                Consultar por WhatsApp
              </a>
            </section>
          ) : data.kind === "missing-configuration" ? (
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
                      href={`/reservar/pilates?semana=${data.currentWeek}`}
                    >
                      Ver semana actual
                    </Link>
                  ) : null}
                  {data.selectedWeek !== data.nextWeek ? (
                    <Link
                      className={styles.secondaryButton}
                      href={`/reservar/pilates?semana=${data.nextWeek}`}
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
                .find((balance) => balance.area === "PILATES")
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
              <PilatesBooking
                slots={data.slots.filter(
                  (slot) => slot.nivel === patient.nivelPilates,
                )}
                weekStart={data.selectedWeek}
              />
            </>
          )}
        </div>
      </main>
    </>
  );
}

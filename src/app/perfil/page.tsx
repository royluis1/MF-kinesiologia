import Link from "next/link";
import PatientNavigation from "@/components/PatientNavigation";
import PaymentNoticeButton from "@/components/PaymentNoticeButton";
import { requirePatient } from "@/lib/patient-auth";
import {
  formatArea,
  formatDateKey,
  formatReservationDate,
} from "@/lib/patient-booking-view";
import { saldoPorArea } from "@/lib/reservations/server";
import { getPrismaClient } from "@/lib/prisma";
import { whatsappHref } from "@/lib/whatsapp";
import styles from "@/app/patient.module.css";

const whatsappUrl = whatsappHref("Hola, quiero consultar por mi pack.");

function historyStatus(state: string) {
  switch (state) {
    case "ASISTIO":
      return "Asistió";
    case "AUSENTE":
      return "Faltó";
    case "CANCELADA_PACIENTE":
      return "Cancelaste";
    case "CANCELADA_CENTRO":
      return "Canceló el centro";
    case "CANCELADA_PERSONAL":
      return "Canceló el personal";
    default:
      return "Reservada";
  }
}

export default async function PatientProfilePage() {
  const patient = await requirePatient("/perfil");
  const prisma = getPrismaClient();
  const [balances, history, pendingNotice] = await Promise.all([
    saldoPorArea({ id: patient.id }),
    prisma.reserva.findMany({
      where: {
        userId: patient.id,
        OR: [
          { fechaHoraInicio: { lt: new Date() } },
          { estado: { not: "RESERVADA" } },
        ],
      },
      include: { categoria: { select: { nombre: true } } },
      orderBy: { fechaHoraInicio: "desc" },
    }),
    prisma.avisoPago.findFirst({
      where: { userId: patient.id, estado: "PENDIENTE" },
      select: { id: true },
    }),
  ]);
  const hasActivePack = balances.some((balance) =>
    balance.packs.some(
      (pack) => !pack.vencido && pack.clasesRestantes > 0,
    ),
  );

  return (
    <>
      <PatientNavigation nombre={patient.nombre} />
      <main className={styles.page}>
        <div className={styles.content}>
          <header className={styles.heading}>
            <p className={styles.eyebrow}>Tu cuenta</p>
            <h1 className={styles.title}>Hola, {patient.nombre}</h1>
            <p className={styles.muted}>
              Celular: {patient.celular}
            </p>
          </header>

          <section aria-labelledby="balance-title" className={styles.card}>
            <h2 id="balance-title">Saldo por área</h2>
            <div className={styles.balances}>
              {balances.map((balance) => {
                const activePacks = balance.packs
                  .filter(
                    (pack) => !pack.vencido && pack.clasesRestantes > 0,
                  )
                  .sort((left, right) =>
                    left.fechaVencimiento.localeCompare(right.fechaVencimiento),
                  );
                return (
                  <article className={styles.balanceCard} key={balance.area}>
                    <h3>{formatArea(balance.area)}</h3>
                    <strong className={styles.balanceNumber}>
                      {balance.clasesRestantes}{" "}
                      {balance.clasesRestantes === 1 ? "clase" : "clases"}
                    </strong>
                    {activePacks.length === 1 ? (
                      <p className={styles.muted}>
                        Vence el{" "}
                        {formatDateKey(activePacks[0].fechaVencimiento)}.
                      </p>
                    ) : activePacks.length > 1 ? (
                      <ul className={styles.packList}>
                        {activePacks.map((pack) => (
                          <li key={pack.packId}>
                            {pack.clasesRestantes} clases · vencen el{" "}
                            {formatDateKey(pack.fechaVencimiento)}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className={styles.muted}>No tenés clases vigentes.</p>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {!hasActivePack ? (
            <section className={styles.notice}>
              <p>
                Tu pack todavía no está activo, escribinos por WhatsApp.
              </p>
              <a className={styles.primaryButton} href={whatsappUrl}>
                Escribir por WhatsApp
              </a>
            </section>
          ) : null}

          <section className={styles.card}>
            <h2>¿Ya pagaste?</h2>
            <p className={styles.muted}>
              Avisale a secretaría. La activación del pack se hace manualmente;
              este botón no procesa pagos.
            </p>
            <PaymentNoticeButton alreadyPending={Boolean(pendingNotice)} />
          </section>

          <section aria-labelledby="history-title" className={styles.card}>
            <h2 id="history-title">Historial de clases</h2>
            {history.length ? (
              <ul className={styles.historyList}>
                {history.map((reservation) => (
                  <li className={styles.historyItem} key={reservation.id}>
                    <div>
                      <strong>{reservation.categoria.nombre}</strong>
                      <p className={styles.muted}>
                        {formatArea(reservation.area)} ·{" "}
                        {formatReservationDate(reservation.fechaHoraInicio)}
                      </p>
                    </div>
                    <span className={styles.pill}>
                      {historyStatus(reservation.estado)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.muted}>Todavía no tenés clases en el historial.</p>
            )}
            <Link href="/mis-turnos">Ver próximos turnos</Link>
          </section>
        </div>
      </main>
    </>
  );
}

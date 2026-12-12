import { reactivateExpiredPackAction } from "@/app/admin/owner-actions";
import { getPrismaClient } from "@/lib/prisma";
import { DEFAULT_TIME_ZONE, isClassConsumed, localDateKey } from "@/lib/reservations/domain";
import styles from "../admin.module.css";

type SearchParams = {
  error?: string | string[];
  ok?: string | string[];
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function futureDate(days: number) {
  const date = new Date(
    `${localDateKey(new Date(), DEFAULT_TIME_ZONE)}T00:00:00.000Z`,
  );
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export default async function ExpiredPacksSection({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [params, packs] = await Promise.all([
    searchParams,
    getPrismaClient().pack.findMany({
      where: {
        fechaVencimiento: {
          lt: new Date(`${localDateKey(new Date(), DEFAULT_TIME_ZONE)}T00:00:00.000Z`),
        },
      },
      include: {
        usuario: { select: { nombre: true, celular: true, email: true } },
        reservas: { select: { estado: true } },
      },
      orderBy: { fechaVencimiento: "desc" },
      take: 100,
    }),
  ]);
  const proposedExpiry = futureDate(30);

  return (
    <section className={styles.stack}>
      <header>
        <p className={styles.eyebrow}>Solo para el dueño</p>
        <h1 className={styles.title}>Reactivar packs vencidos</h1>
        <p className={styles.muted}>
          Se conserva únicamente el saldo no usado. La reactivación exige un nuevo vencimiento y un motivo, y queda registrada en auditoría.
        </p>
      </header>
      {first(params.error) ? <p className={styles.errorMessage} role="alert">{first(params.error)}</p> : null}
      {first(params.ok) ? <p className={styles.successMessage} role="status">{first(params.ok)}</p> : null}
      {packs.length ? packs.map((pack) => {
        const used = pack.reservas.filter((reservation) =>
          isClassConsumed(reservation.estado),
        ).length;
        const remaining = Math.max(0, pack.clasesTotales - used);
        return (
          <article className={styles.card} key={pack.id}>
            <h2>{pack.usuario.nombre ?? "Paciente"} · {pack.area === "PILATES" ? "Pilates" : "Kinesiología"}</h2>
            <dl className={styles.dataList}>
              <dt>Contacto</dt><dd>{pack.usuario.celular ?? "Sin celular"} · {pack.usuario.email ?? "Sin correo"}</dd>
              <dt>Venció</dt><dd>{pack.fechaVencimiento.toISOString().slice(0, 10)}</dd>
              <dt>Saldo no usado</dt><dd>{remaining} de {pack.clasesTotales} clases</dd>
            </dl>
            {remaining ? (
              <form action={reactivateExpiredPackAction} className={styles.stack}>
                <input name="packId" type="hidden" value={pack.id} />
                <div className={styles.formRow}>
                  <label className={styles.field}>
                    Nuevo vencimiento
                    <input defaultValue={proposedExpiry} min={futureDate(1)} name="nuevoVencimiento" required type="date" />
                  </label>
                  <label className={styles.field}>
                    Motivo obligatorio
                    <input maxLength={500} minLength={5} name="motivo" required />
                  </label>
                </div>
                <button className={styles.primaryButton} type="submit">Reactivar pack con saldo restante</button>
              </form>
            ) : (
              <p className={styles.muted}>No quedan clases para reactivar.</p>
            )}
          </article>
        );
      }) : (
        <p className={styles.card}>No hay packs vencidos.</p>
      )}
    </section>
  );
}

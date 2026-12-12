import { getPrismaClient } from "@/lib/prisma";
import styles from "../admin.module.css";

type SearchParams = {
  desde?: string | string[];
  hasta?: string | string[];
  actor?: string | string[];
  accion?: string | string[];
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function validDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function displayDate(value: Date) {
  return value.toLocaleString("es-AR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Argentina/Buenos_Aires",
  });
}

export default async function AuditSection({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const desde = first(params.desde);
  const hasta = first(params.hasta);
  const actor = first(params.actor)?.trim();
  const accion = first(params.accion)?.trim();
  const dateRangeValid =
    (!desde || validDate(desde)) &&
    (!hasta || validDate(hasta)) &&
    (!desde || !hasta || desde <= hasta);
  const exclusiveHasta = hasta && validDate(hasta)
    ? new Date(`${hasta}T00:00:00.000Z`)
    : undefined;
  exclusiveHasta?.setUTCDate(exclusiveHasta.getUTCDate() + 1);
  const logs = dateRangeValid
    ? await getPrismaClient().logAuditoria.findMany({
        where: {
          ...(desde || hasta
            ? {
                cuando: {
                  ...(desde
                    ? { gte: new Date(`${desde}T00:00:00.000Z`) }
                    : {}),
                  ...(exclusiveHasta
                    ? { lt: exclusiveHasta }
                    : {}),
                },
              }
            : {}),
          ...(accion ? { que: { contains: accion, mode: "insensitive" } } : {}),
          ...(actor
            ? {
                quien: {
                  is: {
                    OR: [
                      { email: { contains: actor, mode: "insensitive" } },
                      { nombre: { contains: actor, mode: "insensitive" } },
                    ],
                  },
                },
              }
            : {}),
        },
        include: { quien: { select: { nombre: true, email: true } } },
        orderBy: { cuando: "desc" },
        take: 100,
      })
    : [];

  return (
    <section className={styles.stack}>
      <header>
        <p className={styles.eyebrow}>Solo para el dueño</p>
        <h1 className={styles.title}>Registro de cambios</h1>
        <p className={styles.muted}>Últimos 100 resultados, del más reciente al más antiguo.</p>
      </header>
      {!dateRangeValid ? (
        <p className={styles.errorMessage} role="alert">Revisá el rango de fechas.</p>
      ) : null}
      <form className={styles.card} method="get">
        <h2>Filtros</h2>
        <div className={styles.formRow}>
          <label className={styles.field}>Desde<input defaultValue={desde} name="desde" type="date" /></label>
          <label className={styles.field}>Hasta<input defaultValue={hasta} name="hasta" type="date" /></label>
          <label className={styles.field}>Persona (nombre o correo)<input defaultValue={actor} maxLength={320} name="actor" /></label>
          <label className={styles.field}>Acción<input defaultValue={accion} maxLength={120} name="accion" /></label>
        </div>
        <button className={styles.primaryButton} type="submit">Aplicar filtros</button>
      </form>
      <section className={styles.card}>
        <h2>Cambios encontrados: {logs.length}</h2>
        {logs.length ? (
          <ol className={styles.auditList}>
            {logs.map((log) => (
              <li className={styles.auditItem} key={log.id}>
                <div>
                  <strong>{log.que}</strong>
                  <p className={styles.muted}>
                    {displayDate(log.cuando)} · {log.quien?.nombre ?? log.quien?.email ?? "Usuario desconocido"}
                  </p>
                </div>
                {log.detalle ? (
                  <pre className={styles.auditDetail}>
                    {JSON.stringify(log.detalle, null, 2)}
                  </pre>
                ) : null}
              </li>
            ))}
          </ol>
        ) : <p className={styles.muted}>No hay cambios que coincidan con los filtros.</p>}
      </section>
    </section>
  );
}

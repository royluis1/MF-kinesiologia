import Link from "next/link";
import { z } from "zod";
import AddPackForm from "@/components/AddPackForm";
import { getPrismaClient } from "@/lib/prisma";
import { isClassConsumed, localDateKey, DEFAULT_TIME_ZONE } from "@/lib/reservations/domain";
import { formatArea } from "@/lib/patient-booking-view";
import styles from "../admin.module.css";

type SearchParams = {
  busqueda?: string | string[];
  paciente?: string | string[];
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function PacksSection({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = firstParam(params.busqueda)?.trim().slice(0, 120) ?? "";
  const requestedPatientId = firstParam(params.paciente);
  const patientId = z.string().uuid().safeParse(requestedPatientId).success
    ? requestedPatientId
    : undefined;
  const prisma = getPrismaClient();
  const [patients, patient] = await Promise.all([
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
          select: { id: true, nombre: true, celular: true, email: true },
          orderBy: { nombre: "asc" },
          take: 50,
        })
      : Promise.resolve([]),
    patientId
      ? prisma.user.findFirst({
          where: { id: patientId, rol: "PACIENTE", activo: true },
          select: {
            id: true,
            nombre: true,
            celular: true,
            email: true,
          },
        })
      : Promise.resolve(null),
  ]);
  const [packs, reservations] = patient
    ? await Promise.all([
        prisma.pack.findMany({
          where: { userId: patient.id },
          orderBy: { fechaCompra: "desc" },
        }),
        prisma.reserva.findMany({
          where: { userId: patient.id },
          select: { packId: true, estado: true },
        }),
      ])
    : [[], []];
  const today = localDateKey(new Date(), DEFAULT_TIME_ZONE);

  return (
    <section className={styles.stack}>
      <header>
        <p className={styles.eyebrow}>Administración</p>
        <h1 className={styles.title}>Packs</h1>
      </header>

      <form className={styles.card} method="get">
        <h2>Elegí un paciente</h2>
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
          <button className={styles.primaryButton} type="submit">
            Buscar
          </button>
        </div>
      </form>

      {query ? (
        <div className={styles.card}>
          <h2>Resultados</h2>
          {patients.length ? (
            <ul className={styles.patientResults}>
              {patients.map((result) => (
                <li className={styles.patientResult} key={result.id}>
                  <div>
                    <strong>{result.nombre ?? "Paciente"}</strong>
                    <p className={styles.muted}>
                      {result.celular ?? "Sin celular"} ·{" "}
                      {result.email ?? "Sin cuenta web"}
                    </p>
                  </div>
                  <Link
                    href={`/admin/packs?busqueda=${encodeURIComponent(
                      query,
                    )}&paciente=${result.id}`}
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
        <>
          <div className={styles.card}>
            <h2>{patient.nombre ?? "Paciente"}</h2>
            <p className={styles.muted}>
              {patient.celular ?? "Sin celular"} ·{" "}
              {patient.email ?? "Sin cuenta web"}
            </p>
          </div>

          <AddPackForm patientId={patient.id} today={today} />

          <div className={styles.card}>
            <h2>Packs registrados</h2>
            {packs.length ? (
              <ul className={styles.patientResults}>
                {packs.map((pack) => {
                  const used = reservations.filter(
                    (reservation) =>
                      reservation.packId === pack.id &&
                      isClassConsumed(reservation.estado),
                  ).length;
                  const expiry = pack.fechaVencimiento
                    .toISOString()
                    .slice(0, 10);
                  const expired = expiry < today;
                  return (
                    <li className={styles.patientResult} key={pack.id}>
                      <div>
                        <strong>{formatArea(pack.area)}</strong>
                        <p className={styles.muted}>
                          {expired
                            ? "Vencido"
                            : `${Math.max(0, pack.clasesTotales - used)} de ${pack.clasesTotales} clases disponibles`}
                          {" · "}
                          vence el{" "}
                          {pack.fechaVencimiento.toLocaleDateString("es-AR", {
                            timeZone: "UTC",
                          })}
                          {" · "}
                          {pack.formaPago}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className={styles.muted}>Todavía no tiene packs.</p>
            )}
            <p className={styles.fieldHint}>
              Los packs vencidos no se extienden desde esta pantalla. Para
              cargar clases, registrá un nuevo pack.
            </p>
          </div>
        </>
      ) : patientId ? (
        <p className={styles.muted}>No encontramos un paciente activo con esa ficha.</p>
      ) : null}
    </section>
  );
}

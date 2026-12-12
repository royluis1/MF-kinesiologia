import Link from "next/link";
import { z } from "zod";
import CreatePatientForm from "@/components/CreatePatientForm";
import AdministrativeNoteForm from "@/components/AdministrativeNoteForm";
import { getPrismaClient } from "@/lib/prisma";
import { isClassConsumed } from "@/lib/reservations/domain";
import {
  formatArea,
  formatReservationDate,
} from "@/lib/patient-booking-view";
import { localDateKey, DEFAULT_TIME_ZONE } from "@/lib/reservations/domain";
import styles from "../admin.module.css";

type SearchParams = {
  busqueda?: string | string[];
  paciente?: string | string[];
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function reservationStatus(state: string) {
  switch (state) {
    case "ASISTIO":
      return "Asistió";
    case "AUSENTE":
      return "Faltó";
    case "CANCELADA_PACIENTE":
      return "Canceló el paciente";
    case "CANCELADA_PERSONAL":
      return "Canceló el personal";
    case "CANCELADA_CENTRO":
      return "Canceló el centro";
    default:
      return "Reservada";
  }
}

function formatDateOnly(value: Date) {
  return value.toLocaleDateString("es-AR", { timeZone: "UTC" });
}

export default async function PatientsSection({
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
  const [patients, selectedPatient] = await Promise.all([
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
          },
          orderBy: { nombre: "asc" },
          take: 50,
        })
      : Promise.resolve([]),
    patientId
      ? prisma.user.findFirst({
          where: { id: patientId, rol: "PACIENTE" },
          include: {
            perfilPaciente: {
              select: {
                nivelPilates: true,
                notaAdministrativa: true,
              },
            },
          },
        })
      : Promise.resolve(null),
  ]);
  const [packs, reservations] = selectedPatient
    ? await Promise.all([
        prisma.pack.findMany({
          where: { userId: selectedPatient.id },
          orderBy: { fechaCompra: "desc" },
        }),
        prisma.reserva.findMany({
          where: { userId: selectedPatient.id },
          include: { categoria: { select: { nombre: true } } },
          orderBy: { fechaHoraInicio: "desc" },
        }),
      ])
    : [[], []];
  const today = localDateKey(new Date(), DEFAULT_TIME_ZONE);

  return (
    <section className={styles.stack}>
      <header>
        <p className={styles.eyebrow}>Administración</p>
        <h1 className={styles.title}>Pacientes</h1>
      </header>

      <CreatePatientForm />

      <form className={styles.card} method="get">
        <h2>Buscar paciente</h2>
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
          <h2>Resultados{patients.length === 50 ? " (primeros 50)" : ""}</h2>
          {patients.length ? (
            <ul className={styles.patientResults}>
              {patients.map((patient) => (
                <li className={styles.patientResult} key={patient.id}>
                  <div>
                    <strong>{patient.nombre ?? "Sin nombre"}</strong>
                    <p className={styles.muted}>
                      {patient.celular ?? "Sin celular"} ·{" "}
                      {patient.email ?? "Sin cuenta web"}
                    </p>
                  </div>
                  <Link
                    href={`/admin/pacientes?busqueda=${encodeURIComponent(
                      query,
                    )}&paciente=${patient.id}`}
                  >
                    Abrir ficha
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>No encontramos pacientes con esos datos.</p>
          )}
        </div>
      ) : (
        <p className={styles.muted}>
          Ingresá un nombre, celular o correo para encontrar una ficha.
        </p>
      )}

      {selectedPatient ? (
        <>
          <div className={styles.card}>
            <h2>{selectedPatient.nombre ?? "Paciente"}</h2>
            <dl className={styles.dataList}>
              <dt>Celular</dt>
              <dd>{selectedPatient.celular ?? "Sin celular"}</dd>
              <dt>Correo</dt>
              <dd>{selectedPatient.email ?? "Sin cuenta web"}</dd>
              <dt>Nivel de Pilates</dt>
              <dd>
                {selectedPatient.perfilPaciente?.nivelPilates ?? "Sin asignar"}
              </dd>
            </dl>
            <div className={styles.tabRow}>
              <Link href={`/admin/packs?paciente=${selectedPatient.id}`}>
                Agregar pack
              </Link>
              <Link href={`/admin/calendarios?pacienteId=${selectedPatient.id}`}>
                Anotar en un turno
              </Link>
            </div>
          </div>

          <AdministrativeNoteForm
            note={selectedPatient.perfilPaciente?.notaAdministrativa ?? ""}
            patientId={selectedPatient.id}
          />

          <div className={styles.card}>
            <h2>Packs por área</h2>
            {packs.length ? (
              <div className={styles.twoColumns}>
                {(["KINESIOLOGIA", "PILATES"] as const).map((area) => {
                  const areaPacks = packs.filter((pack) => pack.area === area);
                  return (
                    <section key={area}>
                      <h3>{formatArea(area)}</h3>
                      {areaPacks.length ? (
                        <ul>
                          {areaPacks.map((pack) => {
                            const used = reservations.filter(
                              (reservation) =>
                                reservation.packId === pack.id &&
                                isClassConsumed(reservation.estado),
                            ).length;
                            const expiry = pack.fechaVencimiento
                              .toISOString()
                              .slice(0, 10);
                            const expired = expiry < today;
                            const remaining = expired
                              ? 0
                              : Math.max(0, pack.clasesTotales - used);
                            return (
                              <li key={pack.id}>
                                <strong>
                                  {remaining} de {pack.clasesTotales} clases
                                </strong>
                                {" · "}
                                {expired ? "Vencido" : `vence el ${formatDateOnly(pack.fechaVencimiento)}`}
                                {" · "}
                                {pack.clasesPorSemana} por semana
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className={styles.muted}>Sin packs.</p>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : (
              <p className={styles.muted}>Este paciente todavía no tiene packs.</p>
            )}
          </div>

          <div className={styles.card}>
            <h2>Historial de asistencia y turnos</h2>
            {reservations.length ? (
              <ul className={styles.staffList}>
                {reservations.map((reservation) => (
                  <li className={styles.staffItem} key={reservation.id}>
                    <div>
                      <strong>{reservation.categoria.nombre}</strong>
                      <p className={styles.muted}>
                        {formatArea(reservation.area)} ·{" "}
                        {formatReservationDate(reservation.fechaHoraInicio)}
                      </p>
                    </div>
                    <span className={styles.statusPill}>
                      {reservationStatus(reservation.estado)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.muted}>Todavía no tiene turnos registrados.</p>
            )}
          </div>
        </>
      ) : patientId ? (
        <p className={styles.muted}>No encontramos esa ficha de paciente.</p>
      ) : null}
    </section>
  );
}

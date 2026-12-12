import { notFound } from "next/navigation";
import { RolPersonal } from "@/generated/prisma/client";
import { saveStaffAuthorization } from "@/app/admin/actions";
import { requireAdminSection } from "@/lib/admin-auth";
import {
  getAdminSection,
  isAdminSectionSlug,
} from "@/lib/admin-permissions";
import { getPrismaClient } from "@/lib/prisma";
import MarkPaymentNoticeButton from "@/components/MarkPaymentNoticeButton";
import PatientsSection from "@/app/admin/sections/PatientsSection";
import PacksSection from "@/app/admin/sections/PacksSection";
import CalendarSection from "@/app/admin/sections/CalendarSection";
import AttendanceSection from "@/app/admin/sections/AttendanceSection";
import ClosuresSection from "@/app/admin/sections/ClosuresSection";
import OwnerSettingsSection from "@/app/admin/sections/OwnerSettingsSections";
import ExpiredPacksSection from "@/app/admin/sections/ExpiredPacksSection";
import AuditSection from "@/app/admin/sections/AuditSection";
import PublicContentSection from "@/app/admin/sections/PublicContentSection";
import styles from "../admin.module.css";

type AdminPageSearchParams = {
  busqueda?: string | string[];
  paciente?: string | string[];
  area?: string | string[];
  vista?: string | string[];
  fecha?: string | string[];
  nivel?: string | string[];
  pacienteId?: string | string[];
  resultado?: string | string[];
  preview?: string | string[];
  desde?: string | string[];
  hasta?: string | string[];
  motivo?: string | string[];
  cerrado?: string | string[];
  error?: string | string[];
  ok?: string | string[];
  reprogramado?: string | string[];
  actor?: string | string[];
  accion?: string | string[];
};

export default async function AdminSectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<AdminPageSearchParams>;
}) {
  const { section } = await params;
  if (!isAdminSectionSlug(section)) {
    notFound();
  }

  await requireAdminSection(section);
  const sectionInfo = getAdminSection(section);

  if (section === "pacientes") {
    return <PatientsSection searchParams={searchParams} />;
  }

  if (section === "packs") {
    return <PacksSection searchParams={searchParams} />;
  }

  if (section === "calendarios") {
    return <CalendarSection searchParams={searchParams} />;
  }

  if (section === "asistencia") {
    return <AttendanceSection />;
  }

  if (section === "feriados") {
    return <ClosuresSection searchParams={searchParams} />;
  }

  if (
    section === "horarios" ||
    section === "cupos" ||
    section === "categorias" ||
    section === "planes"
  ) {
    return <OwnerSettingsSection section={section} searchParams={searchParams} />;
  }

  if (section === "packs-vencidos") {
    return <ExpiredPacksSection searchParams={searchParams} />;
  }

  if (section === "auditoria") {
    return <AuditSection searchParams={searchParams} />;
  }

  if (section === "equipo") {
    return <PublicContentSection searchParams={searchParams} />;
  }

  if (section === "avisos-pago") {
    const notices = await getPrismaClient().avisoPago.findMany({
      where: { estado: "PENDIENTE" },
      include: {
        usuario: {
          select: { nombre: true, email: true, celular: true },
        },
      },
      orderBy: { creadoEn: "asc" },
    });

    return (
      <section className={styles.stack}>
        <div>
          <p className={styles.eyebrow}>Administración</p>
          <h1 className={styles.title}>{sectionInfo.label}</h1>
          <p className={styles.muted}>
            Personas que avisaron que ya pagaron y esperan la activación manual
            de su pack.
          </p>
        </div>
        <div className={styles.card}>
          <h2>Avisos pendientes ({notices.length})</h2>
          {notices.length ? (
            <ul className={styles.staffList}>
              {notices.map((notice) => (
                <li className={styles.staffItem} key={notice.id}>
                  <div>
                    <strong>{notice.usuario.nombre ?? "Paciente"}</strong>
                    <p className={styles.muted}>
                      {notice.usuario.celular ?? "Sin celular"} ·{" "}
                      {notice.usuario.email ?? "Sin correo"}
                    </p>
                    <p className={styles.muted}>
                      Avisó el{" "}
                      {notice.creadoEn.toLocaleString("es-AR", {
                        dateStyle: "short",
                        timeStyle: "short",
                        timeZone: "America/Argentina/Buenos_Aires",
                      })}
                    </p>
                  </div>
                  <MarkPaymentNoticeButton noticeId={notice.id} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>No hay avisos de pago pendientes.</p>
          )}
        </div>
      </section>
    );
  }

  if (section === "personal") {
    const staff = await getPrismaClient().personalAutorizado.findMany({
      orderBy: { email: "asc" },
    });

    return (
      <section className={styles.stack}>
        <div>
          <p className={styles.eyebrow}>Administración</p>
          <h1 className={styles.title}>{sectionInfo.label}</h1>
          <p className={styles.muted}>
            Solo el dueño puede habilitar, deshabilitar o cambiar el rol del
            personal.
          </p>
        </div>

        <form action={saveStaffAuthorization} className={styles.card}>
          <h2>Autorizar un correo</h2>
          <div className={styles.formRow}>
            <label className={styles.field}>
              Correo de Google
              <input autoComplete="email" name="email" required type="email" />
            </label>
            <label className={styles.field}>
              Rol
              <select defaultValue={RolPersonal.SECRETARIA} name="rol">
                <option value={RolPersonal.SECRETARIA}>Secretaría</option>
                <option value={RolPersonal.DUENO}>Dueño</option>
              </select>
            </label>
          </div>
          <input name="activo" type="hidden" value="true" />
          <button className={styles.primaryButton} type="submit">
            Autorizar correo
          </button>
        </form>

        <div className={styles.card}>
          <h2>Personal autorizado</h2>
          {staff.length ? (
            <ul className={styles.staffList}>
              {staff.map((person) => (
                <li className={styles.staffItem} key={person.email}>
                  <div>
                    <strong>{person.email}</strong>
                    <p className={styles.muted}>
                      {person.rol === RolPersonal.DUENO
                        ? "Dueño"
                        : "Secretaría"}{" "}
                      · {person.activo ? "Activo" : "Desactivado"}
                    </p>
                  </div>
                  <form action={saveStaffAuthorization} className={styles.inlineForm}>
                    <input name="email" type="hidden" value={person.email} />
                    <label className={styles.visuallyHidden} htmlFor={`role-${person.email}`}>
                      Rol para {person.email}
                    </label>
                    <select
                      defaultValue={person.rol}
                      id={`role-${person.email}`}
                      name="rol"
                    >
                      <option value={RolPersonal.SECRETARIA}>Secretaría</option>
                      <option value={RolPersonal.DUENO}>Dueño</option>
                    </select>
                    <input
                      name="activo"
                      type="hidden"
                      value={person.activo ? "false" : "true"}
                    />
                    <button className={styles.secondaryButton} type="submit">
                      {person.activo ? "Desactivar" : "Activar"}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>Todavía no hay correos cargados.</p>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className={styles.stack}>
      <div>
        <p className={styles.eyebrow}>Administración</p>
        <h1 className={styles.title}>{sectionInfo.label}</h1>
      </div>
      <div className={styles.card}>
        <p className={styles.muted}>
          Esta sección está habilitada para tu rol. La gestión de{" "}
          {sectionInfo.label.toLowerCase()} todavía no está implementada.
        </p>
      </div>
    </section>
  );
}

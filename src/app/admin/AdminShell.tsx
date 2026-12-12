import Link from "next/link";
import type { ReactNode } from "react";
import { signOutAction } from "@/app/auth-actions";
import type { StaffRole } from "@/lib/auth-types";
import { ADMIN_PERMISSIONS } from "@/lib/admin-permissions";
import styles from "./admin.module.css";

export default function AdminShell({
  children,
  nombre,
  rol,
}: {
  children: ReactNode;
  nombre: string;
  rol: StaffRole;
}) {
  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <Link className={styles.brand} href="/admin">
          MF Kinesiología Activa
        </Link>
        <p className={styles.role}>
          {rol === "DUENO" ? "Dueño" : "Secretaría"}
        </p>
        <nav aria-label="Menú de administración" className={styles.nav}>
          {ADMIN_PERMISSIONS[rol].sections.map((section) => (
            <Link
              className={styles.navLink}
              href={`/admin/${section.slug}`}
              key={section.slug}
            >
              {section.label}
            </Link>
          ))}
        </nav>
        <Link className={styles.backLink} href="/">
          Volver al sitio
        </Link>
      </aside>
      <div className={styles.main}>
        <header className={styles.topbar}>
          <span>{nombre}</span>
          <form action={signOutAction}>
            <button className={styles.secondaryButton} type="submit">
              Cerrar sesión
            </button>
          </form>
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}

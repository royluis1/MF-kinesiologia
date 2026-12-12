import Link from "next/link";
import { signOutAction } from "@/app/auth-actions";
import styles from "@/app/patient.module.css";

export default function PatientNavigation({ nombre }: { nombre: string }) {
  return (
    <header className={styles.header}>
      <Link className={styles.brand} href="/perfil">
        MF Kinesiología Activa
      </Link>
      <nav aria-label="Menú del paciente" className={styles.navigation}>
        <Link href="/perfil">Mi perfil</Link>
        <Link href="/reservar/kinesiologia">Kinesiología</Link>
        <Link href="/reservar/pilates">Pilates</Link>
        <Link href="/mis-turnos">Mis turnos</Link>
      </nav>
      <div className={styles.userActions}>
        <span>{nombre}</span>
        <form action={signOutAction}>
          <button className={styles.linkButton} type="submit">
            Cerrar sesión
          </button>
        </form>
      </div>
    </header>
  );
}

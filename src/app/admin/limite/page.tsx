import Link from "next/link";
import { z } from "zod";
import styles from "../admin.module.css";

export default async function AdminRateLimitPage({
  searchParams,
}: {
  searchParams: Promise<{ segundos?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawSeconds = Array.isArray(params.segundos)
    ? params.segundos[0]
    : params.segundos;
  const parsed = z.coerce.number().int().min(1).max(3600).safeParse(rawSeconds);
  const seconds = parsed.success ? parsed.data : 60;

  return (
    <section className={styles.card}>
      <p className={styles.eyebrow}>Protección de la cuenta</p>
      <h1 className={styles.title}>Esperá antes de volver a intentar</h1>
      <p className={styles.muted}>
        Se alcanzó el límite temporal de intentos para esta acción. Probá de
        nuevo en aproximadamente {seconds} segundos.
      </p>
      <Link className={styles.primaryButton} href="/admin">
        Volver al panel
      </Link>
    </section>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { startGoogleSignIn } from "@/app/ingresar/actions";
import { safeInternalRedirect } from "@/lib/internal-redirect";
import styles from "@/app/auth.module.css";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const params = await searchParams;
  const callbackUrl = safeInternalRedirect(params.callbackUrl);
  const session = await auth();

  if (session?.user.id) {
    redirect(
      `/perfil/completar?callbackUrl=${encodeURIComponent(callbackUrl)}`,
    );
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <p className={styles.eyebrow}>MF Kinesiología Activa</p>
        <h1>Ingresá con Google</h1>
        <p>
          Usamos tu cuenta para identificarte. En tu primer ingreso vas a
          completar tu nombre y celular.
        </p>
        <form action={startGoogleSignIn}>
          <input type="hidden" name="callbackUrl" value={callbackUrl} />
          <button className={styles.button} type="submit">
            Continuar con Google
          </button>
        </form>
        <Link className={styles.backLink} href="/">
          Volver al sitio
        </Link>
      </section>
    </main>
  );
}

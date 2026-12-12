import { redirect } from "next/navigation";
import { auth } from "@/auth";
import ProfileForm from "@/app/perfil/completar/ProfileForm";
import styles from "@/app/auth.module.css";
import { safeInternalRedirect } from "@/lib/internal-redirect";
import { getPrismaClient } from "@/lib/prisma";

export default async function CompleteProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const params = await searchParams;
  const callbackUrl = safeInternalRedirect(params.callbackUrl);
  const session = await auth();

  if (!session?.user.id) {
    redirect(
      `/ingresar?callbackUrl=${encodeURIComponent(callbackUrl)}`,
    );
  }

  const prisma = getPrismaClient();
  const [user, staff] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { activo: true, celular: true, email: true, nombre: true },
    }),
    session.user.email
      ? prisma.personalAutorizado.findUnique({
          where: { email: session.user.email.toLowerCase() },
          select: { activo: true },
        })
      : Promise.resolve(null),
  ]);

  if (!user?.activo) {
    redirect("/sin-acceso");
  }

  if (
    staff?.activo ||
    (user.nombre?.trim() && user.celular?.trim())
  ) {
    redirect(callbackUrl);
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <p className={styles.eyebrow}>Un paso más</p>
        <h1>Completá tus datos</h1>
        <p>Necesitamos tu nombre y celular para gestionar tus turnos.</p>
        <ProfileForm
          callbackUrl={callbackUrl}
          celular={user.celular ?? ""}
          nombre={user.nombre ?? session.user.name ?? ""}
        />
      </section>
    </main>
  );
}

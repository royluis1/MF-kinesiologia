import Link from "next/link";

export default function AccessDeniedPage() {
  return (
    <main className="w" style={{ paddingBlock: "4rem" }}>
      <h1>No tenés acceso a esta sección</h1>
      <p>Si pensás que es un error, contactá al equipo de MF.</p>
      <Link href="/">Volver al inicio</Link>
    </main>
  );
}

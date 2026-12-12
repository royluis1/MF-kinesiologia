import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer>
      <div className="w footer-content">
        <span>© 2026 MF Kinesiología Activa</span>
        <Link href="/privacidad">Aviso de privacidad</Link>
      </div>
    </footer>
  );
}

import Link from "next/link";

export default function EntryCards() {
  return (
    <section className="home-entries">
      <div className="w">
        <h2>Elegí tu actividad</h2>
        <div className="home-entries__grid">
          <Link className="entry-card entry-card--kinesiologia" href="#servicios">
            <span className="entry-card__label">Kinesiología</span>
            <span>Conocé nuestros servicios</span>
            <span className="entry-card__arrow" aria-hidden="true">
              →
            </span>
          </Link>
          <Link className="entry-card entry-card--pilates" href="/pilates">
            <span className="entry-card__label">Pilates</span>
            <span>Clases organizadas por nivel</span>
            <span className="entry-card__arrow" aria-hidden="true">
              →
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}

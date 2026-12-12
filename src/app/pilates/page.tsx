import type { Metadata } from "next";
import Image from "next/image";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import TeamSection from "@/components/TeamSection";
import WhatsAppButton from "@/components/WhatsAppButton";
import { pilatesCover, pilatesLevels } from "@/data/pilates";
import { whatsappHref } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Pilates | MF Kinesiología Activa",
  description:
    "Conocé Pilates en MF Kinesiología Activa, Villa Mercedes. Consultá por los horarios de cada nivel y reservá por WhatsApp.",
};

const reservationUrl = whatsappHref(
  "Hola, quiero reservar una clase de Pilates. ¿Me comparten los horarios disponibles?",
);

export default function PilatesPage() {
  return (
    <>
      <SiteHeader variant="bar" />
      <main className="pilates-page">
        <section className="pilates-cover">
          <div className="w pilates-cover__content">
            <div className="pilates-cover__copy">
              <span className="eyebrow">MF Kinesiología Activa</span>
              <h1>Pilates</h1>
              <p>
                Clases organizadas por nivel: principiante, medio avanzado y
                avanzado.
              </p>
              <a
                className="btn"
                href={reservationUrl}
                target="_blank"
                rel="noopener"
              >
                Reservar por WhatsApp
              </a>
            </div>
            <div className="pilates-cover__photo">
              <Image
                src={pilatesCover.src}
                alt={pilatesCover.alt}
                fill
                priority
                sizes="(max-width: 860px) 90vw, 45vw"
              />
            </div>
          </div>
        </section>
        <div className="w">
          <section className="pilates-schedule">
            <h2>Horarios por nivel</h2>
            <div className="pilates-schedule__grid">
              {pilatesLevels.map((level) => (
                <article className="pilates-level" key={level.name}>
                  <h3>{level.name}</h3>
                  <p>{level.schedule}</p>
                </article>
              ))}
            </div>
          </section>
          <TeamSection area="Pilates" id="equipo-pilates" />
        </div>
      </main>
      <SiteFooter />
      <WhatsAppButton />
    </>
  );
}

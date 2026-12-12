"use client";

import Image from "next/image";
import SiteHeader from "@/components/SiteHeader";

const photos = [
  {
    src: "/fotos/portada-1.jpg",
    alt: "Equipo de MF Kinesiología Activa",
  },
  {
    src: "/fotos/portada-2.jpg",
    alt: "Deportistas en el centro",
  },
  {
    src: "/fotos/portada-3.jpg",
    alt: "Visita en el centro",
  },
];

export default function Hero() {
  return (
    <div className="hx" id="inicio">
      <div className="hx-sl">
        {photos.map((photo, index) => (
          <Image
            key={photo.src}
            src={photo.src}
            alt={photo.alt}
            fill
            sizes="(max-width: 860px) 100vw, 72vw"
            className={`hx-photo hx-photo-${index + 1}`}
            {...(index === 0 ? { priority: true } : { loading: "eager" as const })}
          />
        ))}
      </div>
      <div className="hx-sh" />
      <SiteHeader />
      <div className="hx-tx">
        <div className="hx-in">
          <h1>Volvé a moverte sin dolor.</h1>
          <p>
            Rehabilitación y kinesiología con atención personalizada. Sacá tu
            turno en un minuto y te lo confirmamos por WhatsApp.
          </p>
          <div className="row">
            <a className="hx-b1" href="#turnos">
              Sacar turno
            </a>
            <a
              className="hx-b2"
              href="https://www.google.com/maps/dir/?api=1&amp;destination=Manuel+Lainez+369%2C+Villa+Mercedes%2C+San+Luis"
              target="_blank"
              rel="noopener"
            >
              Cómo llegar
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

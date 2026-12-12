import Link from "next/link";
import type { ReactNode } from "react";
import { connection } from "next/server";
import { services } from "@/data/services";
import { getPrismaClient } from "@/lib/prisma";

const serviceIcons: Record<string, ReactNode> = {
  "kinesiologia-deportiva": (
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="5" r="2" />
      <path d="M12 8v6l-3 6M12 14l3 6M7 10l5-2 5 2" />
    </svg>
  ),
  "kinesiologia-traumatologica": (
    <svg viewBox="0 0 24 24">
      <path d="M12 3v18M7 7l5-4 5 4M7 17l5 4 5-4" />
    </svg>
  ),
  "terapias-manuales": (
    <svg viewBox="0 0 24 24">
      <path d="M3 12h4l2-6 4 12 2-6h6" />
    </svg>
  ),
  "plan-de-rehabilitacion": (
    <svg viewBox="0 0 24 24">
      <path d="M12 3v18M8 6c3 2 5 2 8 0M8 12c3 2 5 2 8 0M8 18c3 2 5 2 8 0" />
    </svg>
  ),
  "plan-de-readaptacion": (
    <svg viewBox="0 0 24 24">
      <path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5" />
    </svg>
  ),
  "plan-de-entrenamiento": (
    <svg viewBox="0 0 24 24">
      <path d="M6 7v10M3 10v4M18 7v10M21 10v4M6 12h12" />
    </svg>
  ),
};

export default async function Treatments() {
  await connection();
  const savedServices = await getPrismaClient().servicioPublico.findMany({
    orderBy: { slug: "asc" },
    select: { slug: true, titulo: true, descripcion: true },
  });
  const serviceItems = savedServices.length
    ? savedServices.map((service) => ({
        slug: service.slug,
        title: service.titulo,
        description: service.descripcion,
      }))
    : services;
  return (
    <section id="servicios">
      <h2>Qué tratamos</h2>
      <p className="sub">
        Kinesiología deportiva, traumatológica y terapias manuales, con planes
        de tratamiento a tu medida. Consultá el valor por sesiones.
      </p>
      <div className="sv">
        {serviceItems.map((service) => (
          <div key={service.slug}>
            <div className="ic">{serviceIcons[service.slug]}</div>
            <h3>
              <Link href={`/servicios/${service.slug}`}>{service.title}</Link>
            </h3>
            <p>{service.description}</p>
            <Link
              className="service-card__action"
              href={`/servicios/${service.slug}`}
            >
              Ver servicio
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

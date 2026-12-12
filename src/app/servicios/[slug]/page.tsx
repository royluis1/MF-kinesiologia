import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import ServiceGallery from "@/components/ServiceGallery";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import WhatsAppButton from "@/components/WhatsAppButton";
import { services } from "@/data/services";
import { getPrismaClient } from "@/lib/prisma";

type ServicePageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return services.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: ServicePageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = services.find((item) => item.slug === slug);

  if (!service) return { title: "Servicio no encontrado" };

  return {
    title: `${service.title} | MF Kinesiología Activa`,
    description: service.description,
  };
}

export default async function ServicePage({ params }: ServicePageProps) {
  const { slug } = await params;
  await connection();
  const savedService = await getPrismaClient().servicioPublico.findUnique({
    where: { slug },
    include: { fotos: { orderBy: { orden: "asc" } } },
  });
  const fallbackService = services.find((item) => item.slug === slug);
  const service = savedService
    ? {
        title: savedService.titulo,
        description: savedService.descripcion,
        gallery: savedService.fotos.map((photo) => ({
          src: photo.fotoUrl,
          alt: photo.alt,
        })),
      }
    : fallbackService;

  if (!service) notFound();

  return (
    <>
      <SiteHeader variant="bar" />
      <main className="service-page">
        <div className="w">
          <header className="service-intro">
            <Link className="service-intro__back" href="/#servicios">
              ← Todos los servicios
            </Link>
            <span className="eyebrow">Kinesiología</span>
            <h1>{service.title}</h1>
            <p>{service.description}</p>
            <Link className="btn" href="/#turnos">
              Sacá tu turno
            </Link>
          </header>
          <section className="service-gallery-section">
            <h2>Galería del centro</h2>
            <p className="sub">
              Imágenes propias del centro para conocer este servicio.
            </p>
            <ServiceGallery photos={service.gallery} />
          </section>
        </div>
      </main>
      <SiteFooter />
      <WhatsAppButton />
    </>
  );
}

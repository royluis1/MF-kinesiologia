import Image from "next/image";
import { connection } from "next/server";
import { professionals, type ProfessionalArea } from "@/data/professionals";
import { getPrismaClient } from "@/lib/prisma";

type TeamSectionProps = {
  area?: ProfessionalArea;
  id?: string;
};

export default async function TeamSection({
  area,
  id = "equipo",
}: TeamSectionProps) {
  await connection();
  const savedTeam = await getPrismaClient().profesional.findMany({
    where: {
      activo: true,
      ...(area ? { area: area === "Pilates" ? "PILATES" : "KINESIOLOGIA" } : {}),
    },
    orderBy: { orden: "asc" },
  });
  const team = savedTeam.length
    ? savedTeam.map((professional) => ({
        id: professional.id,
        name: professional.nombre,
        area: professional.area === "PILATES" ? "Pilates" as const : "Kinesiología" as const,
        specialties: professional.especialidades,
        photo: professional.fotoUrl ?? "/fotos/portada-1.jpg",
        photoAlt: professional.fotoAlt ?? `Foto de ${professional.nombre}`,
        todo: professional.esEjemplo,
      }))
    : professionals.filter((professional) => !area || professional.area === area);

  return (
    <section className="team-section" id={id}>
      <h2>{area ? `Equipo de ${area}` : "Equipo"}</h2>
      <p className="sub">
        Conocé a las personas que forman parte de MF Kinesiología Activa.
      </p>
      <div
        className={`team-grid${team.length === 1 ? " team-grid--single" : ""}`}
      >
        {team.map((professional) => (
          <article className="team-card" key={professional.id}>
            <div className="team-card__photo">
              <Image
                src={professional.photo}
                alt={professional.photoAlt}
                fill
                sizes="(max-width: 860px) 90vw, 33vw"
              />
            </div>
            <div className="team-card__body">
              {professional.todo && (
                <span className="team-card__todo">TODO · Datos de ejemplo</span>
              )}
              <h3>{professional.name}</h3>
              <p>
                <strong>Especialidades:</strong> {professional.specialties}
              </p>
              {professional.todo ? (
                <p className="team-card__photo-note">
                  Foto de referencia del centro; falta completar el retrato.
                </p>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

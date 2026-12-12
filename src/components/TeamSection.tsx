import Image from "next/image";
import { professionals, type ProfessionalArea } from "@/data/professionals";

type TeamSectionProps = {
  area?: ProfessionalArea;
  id?: string;
};

export default function TeamSection({
  area,
  id = "equipo",
}: TeamSectionProps) {
  const team = area
    ? professionals.filter((professional) => professional.area === area)
    : professionals;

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
              <p className="team-card__photo-note">
                Foto de referencia del centro; falta completar el retrato.
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

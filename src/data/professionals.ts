export type ProfessionalArea = "Kinesiología" | "Pilates";

export type Professional = {
  id: string;
  name: string;
  area: ProfessionalArea;
  specialties: string;
  photo: string;
  photoAlt: string;
  todo: boolean;
};

export const professionals: Professional[] = [
  {
    id: "kinesiologia-1",
    name: "Profesional de kinesiología 1",
    area: "Kinesiología",
    specialties: "Falta completar",
    photo: "/fotos/portada-1.jpg",
    photoAlt:
      "Foto de referencia del centro; falta reemplazar por el retrato individual.",
    todo: true,
  },
  {
    id: "kinesiologia-2",
    name: "Profesional de kinesiología 2",
    area: "Kinesiología",
    specialties: "Falta completar",
    photo: "/fotos/portada-3.jpg",
    photoAlt:
      "Foto de referencia del centro; falta reemplazar por el retrato individual.",
    todo: true,
  },
  {
    id: "pilates-1",
    name: "Profesional de Pilates",
    area: "Pilates",
    specialties: "Falta completar",
    photo: "/fotos/portada-1.jpg",
    photoAlt:
      "Foto de referencia del centro; falta reemplazar por el retrato individual.",
    todo: true,
  },
];

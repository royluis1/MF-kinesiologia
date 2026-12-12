export type ServicePhoto = {
  src: string;
  alt: string;
};

export type Service = {
  slug: string;
  title: string;
  description: string;
  gallery: ServicePhoto[];
};

export const services: Service[] = [
  {
    slug: "kinesiologia-deportiva",
    title: "Kinesiología deportiva",
    description: "Rehabilitación, readaptación y reentrenamiento.",
    gallery: [],
  },
  {
    slug: "kinesiologia-traumatologica",
    title: "Kinesiología traumatológica",
    description:
      "Pre y post quirúrgico, columna vertebral y tratamiento de ATM.",
    gallery: [],
  },
  {
    slug: "terapias-manuales",
    title: "Terapias manuales",
    description:
      "Manuales y miofasciales, punción seca, ventosas y MEP Sport.",
    gallery: [],
  },
  {
    slug: "plan-de-rehabilitacion",
    title: "Plan de rehabilitación",
    description:
      "Tratamiento en consultorio (terapias manuales, instrumentales y aparatología) más tratamiento activo en el gimnasio.",
    gallery: [],
  },
  {
    slug: "plan-de-readaptacion",
    title: "Plan de readaptación",
    description:
      "Readaptación física y deportiva después de una lesión, con un plan progresivo y adaptado.",
    gallery: [],
  },
  {
    slug: "plan-de-entrenamiento",
    title: "Plan de entrenamiento",
    description:
      "Plan mensual de entrenamiento físico adaptado a tu deporte o actividad recreativa.",
    gallery: [],
  },
];

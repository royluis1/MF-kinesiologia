import { PrismaPg } from "@prisma/adapter-pg";
import {
  Area,
  DiaSemana,
  PrismaClient,
  RolPersonal,
} from "../src/generated/prisma/client";
import { professionals } from "../src/data/professionals";
import { services } from "../src/data/services";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL es necesaria para ejecutar el seed.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const categories = [
  { area: Area.KINESIOLOGIA, nombre: "Kinesiología deportiva" },
  { area: Area.KINESIOLOGIA, nombre: "Kinesiología traumatológica" },
  { area: Area.KINESIOLOGIA, nombre: "Terapias manuales" },
  { area: Area.KINESIOLOGIA, nombre: "Plan de rehabilitación" },
  { area: Area.KINESIOLOGIA, nombre: "Plan de readaptación" },
  { area: Area.KINESIOLOGIA, nombre: "Plan de entrenamiento" },
  { area: Area.PILATES, nombre: "Pilates" },
];

function localTime(hours: number, minutes: number) {
  return new Date(Date.UTC(1970, 0, 1, hours, minutes));
}

const weeklyHours = [
  ["00000000-0000-4000-8000-000000000001", DiaSemana.LUNES, 7, 30, 11, 0],
  ["00000000-0000-4000-8000-000000000002", DiaSemana.LUNES, 14, 0, 20, 0],
  ["00000000-0000-4000-8000-000000000003", DiaSemana.MARTES, 7, 30, 11, 0],
  ["00000000-0000-4000-8000-000000000004", DiaSemana.MARTES, 14, 0, 20, 0],
  ["00000000-0000-4000-8000-000000000005", DiaSemana.MIERCOLES, 14, 0, 20, 0],
  ["00000000-0000-4000-8000-000000000006", DiaSemana.JUEVES, 7, 30, 11, 0],
  ["00000000-0000-4000-8000-000000000007", DiaSemana.JUEVES, 14, 0, 20, 0],
  ["00000000-0000-4000-8000-000000000008", DiaSemana.VIERNES, 12, 0, 18, 0],
] as const;

async function main() {
  const ownerEmails = (process.env.OWNER_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  const staffEmails = (process.env.STAFF_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  const ownerEmailSet = new Set(ownerEmails);

  for (const email of staffEmails.filter((staffEmail) => !ownerEmailSet.has(staffEmail))) {
    await prisma.personalAutorizado.upsert({
      where: { email },
      update: {},
      create: {
        email,
        rol: RolPersonal.SECRETARIA,
        activo: true,
      },
    });
  }

  for (const email of ownerEmails) {
    await prisma.personalAutorizado.upsert({
      where: { email },
      update: {},
      create: {
        email,
        rol: RolPersonal.DUENO,
        activo: true,
      },
    });
  }

  await prisma.configuracion.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      cupoTotalBloque: 10,
      camillas: 2,
      cupoPilates: 6,
      horasLimiteCancelacion: 8,
      horaAperturaSemana: null,
      zonaHoraria: "America/Argentina/Buenos_Aires",
    },
  });

  for (const category of categories) {
    await prisma.categoria.upsert({
      where: {
        area_nombre: {
          area: category.area,
          nombre: category.nombre,
        },
      },
      update: {},
      create: {
        ...category,
        usaCamilla: null,
        duracionBloques: null,
      },
    });
  }

  for (const [id, dia, startHour, startMinute, endHour, endMinute] of weeklyHours) {
    await prisma.horarioSemanal.upsert({
      where: { id },
      update: {},
      create: {
        id,
        area: Area.KINESIOLOGIA,
        dia,
        horaInicio: localTime(startHour, startMinute),
        horaFin: localTime(endHour, endMinute),
        nivel: null,
      },
    });
  }

  for (const [index, professional] of professionals.entries()) {
    await prisma.profesional.upsert({
      where: { slug: professional.id },
      update: {},
      create: {
        slug: professional.id,
        nombre: professional.name,
        area:
          professional.area === "Pilates"
            ? Area.PILATES
            : Area.KINESIOLOGIA,
        especialidades: professional.specialties,
        fotoUrl: professional.photo,
        fotoAlt: professional.photoAlt,
        esEjemplo: professional.todo,
        activo: true,
        orden: index,
      },
    });
  }

  for (const service of services) {
    await prisma.servicioPublico.upsert({
      where: { slug: service.slug },
      update: {},
      create: {
        slug: service.slug,
        titulo: service.title,
        descripcion: service.description,
      },
    });
  }

  console.info("Seed listo: configuración, categorías y horarios semanales.");
}

main()
  .catch((error: unknown) => {
    console.error("Falló el seed de Prisma:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

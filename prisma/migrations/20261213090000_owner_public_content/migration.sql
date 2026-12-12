CREATE TABLE "Profesional" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "nombre" VARCHAR(150) NOT NULL,
    "area" "Area" NOT NULL,
    "especialidades" TEXT NOT NULL,
    "fotoUrl" VARCHAR(2048),
    "fotoAlt" VARCHAR(300),
    "esEjemplo" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "creadoEn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Profesional_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Profesional_slug_key" ON "Profesional"("slug");
CREATE INDEX "Profesional_activo_orden_idx" ON "Profesional"("activo", "orden");

CREATE TABLE "ServicioPublico" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "titulo" VARCHAR(150) NOT NULL,
    "descripcion" TEXT NOT NULL,
    "creadoEn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ServicioPublico_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ServicioPublico_slug_key" ON "ServicioPublico"("slug");

CREATE TABLE "ServicioFoto" (
    "id" UUID NOT NULL,
    "servicioId" UUID NOT NULL,
    "fotoUrl" VARCHAR(2048) NOT NULL,
    "alt" VARCHAR(300) NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "creadoEn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServicioFoto_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ServicioFoto_servicioId_orden_idx" ON "ServicioFoto"("servicioId", "orden");
ALTER TABLE "ServicioFoto"
ADD CONSTRAINT "ServicioFoto_servicioId_fkey"
FOREIGN KEY ("servicioId") REFERENCES "ServicioPublico"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ReservaCierre" (
    "id" UUID NOT NULL,
    "diaSinActividadId" UUID NOT NULL,
    "reservaId" UUID NOT NULL,
    "reprogramadaEn" TIMESTAMPTZ(3),

    CONSTRAINT "ReservaCierre_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReservaCierre_diaSinActividadId_reservaId_key"
ON "ReservaCierre"("diaSinActividadId", "reservaId");
CREATE INDEX "ReservaCierre_diaSinActividadId_reprogramadaEn_idx"
ON "ReservaCierre"("diaSinActividadId", "reprogramadaEn");
ALTER TABLE "ReservaCierre"
ADD CONSTRAINT "ReservaCierre_diaSinActividadId_fkey"
FOREIGN KEY ("diaSinActividadId") REFERENCES "DiaSinActividad"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReservaCierre"
ADD CONSTRAINT "ReservaCierre_reservaId_fkey"
FOREIGN KEY ("reservaId") REFERENCES "Reserva"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

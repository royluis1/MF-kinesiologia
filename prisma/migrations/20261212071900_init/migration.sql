-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('PACIENTE', 'SECRETARIA', 'DUENO');

-- CreateEnum
CREATE TYPE "Area" AS ENUM ('KINESIOLOGIA', 'PILATES');

-- CreateEnum
CREATE TYPE "NivelPilates" AS ENUM ('PRINCIPIANTE', 'MEDIO', 'AVANZADO');

-- CreateEnum
CREATE TYPE "DiaSemana" AS ENUM ('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO');

-- CreateEnum
CREATE TYPE "EstadoReserva" AS ENUM ('RESERVADA', 'ASISTIO', 'AUSENTE', 'CANCELADA_PACIENTE', 'CANCELADA_CENTRO');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "nombre" VARCHAR(150) NOT NULL,
    "celular" VARCHAR(30),
    "rol" "Rol" NOT NULL DEFAULT 'PACIENTE',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PerfilPaciente" (
    "userId" UUID NOT NULL,
    "nivelPilates" "NivelPilates",
    "notaAdministrativa" TEXT,

    CONSTRAINT "PerfilPaciente_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Categoria" (
    "id" UUID NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "area" "Area" NOT NULL,
    "usaCamilla" BOOLEAN,
    "duracionBloques" INTEGER,
    "activa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Configuracion" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "cupoTotalBloque" INTEGER NOT NULL DEFAULT 10,
    "camillas" INTEGER NOT NULL DEFAULT 2,
    "cupoPilates" INTEGER NOT NULL DEFAULT 6,
    "horasLimiteCancelacion" INTEGER NOT NULL DEFAULT 8,
    "horaAperturaSemana" TIME(0),
    "zonaHoraria" VARCHAR(64) NOT NULL DEFAULT 'America/Argentina/Buenos_Aires',
    "creadoEn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Configuracion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CupoTemporada" (
    "id" UUID NOT NULL,
    "configuracionId" INTEGER NOT NULL DEFAULT 1,
    "desde" DATE NOT NULL,
    "hasta" DATE NOT NULL,
    "cupoTotalBloque" INTEGER NOT NULL,

    CONSTRAINT "CupoTemporada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HorarioSemanal" (
    "id" UUID NOT NULL,
    "area" "Area" NOT NULL,
    "dia" "DiaSemana" NOT NULL,
    "horaInicio" TIME(0) NOT NULL,
    "horaFin" TIME(0) NOT NULL,
    "nivel" "NivelPilates",

    CONSTRAINT "HorarioSemanal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiaSinActividad" (
    "id" UUID NOT NULL,
    "fechaDesde" DATE NOT NULL,
    "fechaHasta" DATE,
    "motivo" VARCHAR(240) NOT NULL,

    CONSTRAINT "DiaSinActividad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FranjaSinActividad" (
    "id" UUID NOT NULL,
    "diaSinActividadId" UUID NOT NULL,
    "area" "Area",
    "categoriaId" UUID,
    "horaInicio" TIME(0) NOT NULL,
    "horaFin" TIME(0) NOT NULL,

    CONSTRAINT "FranjaSinActividad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanPack" (
    "id" UUID NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "area" "Area" NOT NULL,
    "clasesTotales" INTEGER NOT NULL,
    "clasesPorSemana" INTEGER NOT NULL,

    CONSTRAINT "PlanPack_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pack" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "planPackId" UUID,
    "area" "Area" NOT NULL,
    "clasesTotales" INTEGER NOT NULL,
    "clasesPorSemana" INTEGER NOT NULL,
    "fechaCompra" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaVencimiento" DATE NOT NULL,
    "formaPago" VARCHAR(40) NOT NULL,
    "creadoPorId" UUID NOT NULL,

    CONSTRAINT "Pack_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reserva" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "packId" UUID NOT NULL,
    "area" "Area" NOT NULL,
    "categoriaId" UUID NOT NULL,
    "fechaHoraInicio" TIMESTAMPTZ(3) NOT NULL,
    "bloques" INTEGER NOT NULL,
    "estado" "EstadoReserva" NOT NULL DEFAULT 'RESERVADA',
    "creadaPorId" UUID NOT NULL,

    CONSTRAINT "Reserva_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LogAuditoria" (
    "id" UUID NOT NULL,
    "quienId" UUID,
    "que" VARCHAR(120) NOT NULL,
    "cuando" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "detalle" JSONB,

    CONSTRAINT "LogAuditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_rol_activo_idx" ON "User"("rol", "activo");

-- CreateIndex
CREATE INDEX "Categoria_area_activa_idx" ON "Categoria"("area", "activa");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_area_nombre_key" ON "Categoria"("area", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_id_area_key" ON "Categoria"("id", "area");

-- CreateIndex
CREATE INDEX "CupoTemporada_desde_hasta_idx" ON "CupoTemporada"("desde", "hasta");

-- CreateIndex
CREATE UNIQUE INDEX "CupoTemporada_configuracionId_desde_hasta_key" ON "CupoTemporada"("configuracionId", "desde", "hasta");

-- CreateIndex
CREATE INDEX "HorarioSemanal_area_dia_nivel_idx" ON "HorarioSemanal"("area", "dia", "nivel");

-- CreateIndex
CREATE INDEX "HorarioSemanal_dia_idx" ON "HorarioSemanal"("dia");

-- CreateIndex
CREATE INDEX "DiaSinActividad_fechaDesde_fechaHasta_idx" ON "DiaSinActividad"("fechaDesde", "fechaHasta");

-- CreateIndex
CREATE INDEX "FranjaSinActividad_diaSinActividadId_area_idx" ON "FranjaSinActividad"("diaSinActividadId", "area");

-- CreateIndex
CREATE UNIQUE INDEX "PlanPack_area_nombre_key" ON "PlanPack"("area", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "PlanPack_id_area_key" ON "PlanPack"("id", "area");

-- CreateIndex
CREATE INDEX "Pack_userId_area_fechaVencimiento_idx" ON "Pack"("userId", "area", "fechaVencimiento");

-- CreateIndex
CREATE INDEX "Pack_creadoPorId_fechaCompra_idx" ON "Pack"("creadoPorId", "fechaCompra");

-- CreateIndex
CREATE UNIQUE INDEX "Pack_id_area_key" ON "Pack"("id", "area");

-- CreateIndex
CREATE INDEX "Reserva_fechaHoraInicio_area_idx" ON "Reserva"("fechaHoraInicio", "area");

-- CreateIndex
CREATE INDEX "Reserva_area_fechaHoraInicio_estado_idx" ON "Reserva"("area", "fechaHoraInicio", "estado");

-- CreateIndex
CREATE INDEX "Reserva_userId_fechaHoraInicio_idx" ON "Reserva"("userId", "fechaHoraInicio");

-- CreateIndex
CREATE INDEX "Reserva_packId_fechaHoraInicio_idx" ON "Reserva"("packId", "fechaHoraInicio");

-- CreateIndex
CREATE INDEX "LogAuditoria_cuando_idx" ON "LogAuditoria"("cuando");

-- CreateIndex
CREATE INDEX "LogAuditoria_quienId_cuando_idx" ON "LogAuditoria"("quienId", "cuando");

-- AddForeignKey
ALTER TABLE "PerfilPaciente" ADD CONSTRAINT "PerfilPaciente_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CupoTemporada" ADD CONSTRAINT "CupoTemporada_configuracionId_fkey" FOREIGN KEY ("configuracionId") REFERENCES "Configuracion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FranjaSinActividad" ADD CONSTRAINT "FranjaSinActividad_diaSinActividadId_fkey" FOREIGN KEY ("diaSinActividadId") REFERENCES "DiaSinActividad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FranjaSinActividad" ADD CONSTRAINT "FranjaSinActividad_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pack" ADD CONSTRAINT "Pack_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pack" ADD CONSTRAINT "Pack_planPackId_area_fkey" FOREIGN KEY ("planPackId", "area") REFERENCES "PlanPack"("id", "area") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pack" ADD CONSTRAINT "Pack_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_packId_area_fkey" FOREIGN KEY ("packId", "area") REFERENCES "Pack"("id", "area") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_categoriaId_area_fkey" FOREIGN KEY ("categoriaId", "area") REFERENCES "Categoria"("id", "area") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_creadaPorId_fkey" FOREIGN KEY ("creadaPorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogAuditoria" ADD CONSTRAINT "LogAuditoria_quienId_fkey" FOREIGN KEY ("quienId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Categoria"
ADD CONSTRAINT "Categoria_duracionBloques_check"
CHECK ("duracionBloques" IS NULL OR "duracionBloques" IN (1, 2));

ALTER TABLE "Configuracion"
ADD CONSTRAINT "Configuracion_cupos_positivos_check"
CHECK ("cupoTotalBloque" > 0 AND "camillas" > 0 AND "cupoPilates" > 0),
ADD CONSTRAINT "Configuracion_horasLimiteCancelacion_check"
CHECK ("horasLimiteCancelacion" >= 0);

ALTER TABLE "CupoTemporada"
ADD CONSTRAINT "CupoTemporada_rango_cupo_check"
CHECK ("hasta" >= "desde" AND "cupoTotalBloque" > 0);

ALTER TABLE "HorarioSemanal"
ADD CONSTRAINT "HorarioSemanal_rango_check"
CHECK ("horaFin" > "horaInicio"),
ADD CONSTRAINT "HorarioSemanal_nivel_area_check"
CHECK (
    ("area" = 'PILATES' AND "nivel" IS NOT NULL)
    OR ("area" = 'KINESIOLOGIA' AND "nivel" IS NULL)
);

ALTER TABLE "DiaSinActividad"
ADD CONSTRAINT "DiaSinActividad_rango_check"
CHECK ("fechaHasta" IS NULL OR "fechaHasta" >= "fechaDesde");

ALTER TABLE "FranjaSinActividad"
ADD CONSTRAINT "FranjaSinActividad_rango_check"
CHECK ("horaFin" > "horaInicio");

ALTER TABLE "PlanPack"
ADD CONSTRAINT "PlanPack_clases_positivas_check"
CHECK ("clasesTotales" > 0 AND "clasesPorSemana" > 0);

ALTER TABLE "Pack"
ADD CONSTRAINT "Pack_clases_positivas_check"
CHECK ("clasesTotales" > 0 AND "clasesPorSemana" > 0),
ADD CONSTRAINT "Pack_vencimiento_minimo_check"
CHECK (
    "fechaVencimiento" >=
    (("fechaCompra" AT TIME ZONE 'America/Argentina/Buenos_Aires')::date + 30)
);

ALTER TABLE "Reserva"
ADD CONSTRAINT "Reserva_bloques_check"
CHECK ("bloques" IN (1, 2));

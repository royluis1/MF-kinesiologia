CREATE TYPE "RolPersonal" AS ENUM ('SECRETARIA', 'DUENO');

ALTER TABLE "User"
ALTER COLUMN "nombre" DROP NOT NULL;

CREATE TABLE "PersonalAutorizado" (
    "email" VARCHAR(320) NOT NULL,
    "rol" "RolPersonal" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PersonalAutorizado_pkey" PRIMARY KEY ("email")
);

CREATE INDEX "PersonalAutorizado_activo_rol_idx"
ON "PersonalAutorizado"("activo", "rol");

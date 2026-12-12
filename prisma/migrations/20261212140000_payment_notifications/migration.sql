CREATE TYPE "EstadoAvisoPago" AS ENUM ('PENDIENTE', 'ATENDIDO');

CREATE TABLE "AvisoPago" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "estado" "EstadoAvisoPago" NOT NULL DEFAULT 'PENDIENTE',
    "creadoEn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atendidoEn" TIMESTAMPTZ(3),
    "atendidoPorId" UUID,

    CONSTRAINT "AvisoPago_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AvisoPago_estado_creadoEn_idx" ON "AvisoPago"("estado", "creadoEn");
CREATE INDEX "AvisoPago_userId_estado_idx" ON "AvisoPago"("userId", "estado");

ALTER TABLE "AvisoPago"
ADD CONSTRAINT "AvisoPago_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AvisoPago"
ADD CONSTRAINT "AvisoPago_atendidoPorId_fkey"
FOREIGN KEY ("atendidoPorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

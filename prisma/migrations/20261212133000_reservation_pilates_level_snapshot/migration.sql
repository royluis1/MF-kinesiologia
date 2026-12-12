ALTER TABLE "Reserva"
ADD COLUMN "nivelPilates" "NivelPilates";

UPDATE "Reserva"
SET "nivelPilates" = "PerfilPaciente"."nivelPilates"
FROM "PerfilPaciente"
WHERE "Reserva"."userId" = "PerfilPaciente"."userId"
  AND "Reserva"."area" = 'PILATES'
  AND "Reserva"."nivelPilates" IS NULL;

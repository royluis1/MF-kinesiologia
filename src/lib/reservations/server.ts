import "server-only";
import { createReservationService } from "./service";
import { prismaBookingRepository } from "./prisma-repository";

export const {
  obtenerDisponibilidad,
  reservar,
  reservarComoPersonal,
  cancelar,
  marcarAsistencia,
  reprogramar,
  reprogramarCierre,
  cerrarDia,
  cerrarRango,
  saldoPorArea,
  abrirSemanaSiguiente,
} = createReservationService(prismaBookingRepository);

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
  cerrarDia,
  saldoPorArea,
  abrirSemanaSiguiente,
} = createReservationService(prismaBookingRepository);

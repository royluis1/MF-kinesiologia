import {
  BookingRuleError,
  addDays,
  classesUsed,
  localDateKey,
  localDateTimeToInstant,
  openNextWeek,
  obtenerDisponibilidad as calcularDisponibilidad,
  remainingClasses,
  startOfWeek,
  toDateKey,
  validarReserva,
  type BookingArea,
  type BookingConfig,
  type BookingContext,
  type BookingReservation,
  type BookingUser,
  type DateKey,
  type ReservationState,
  DEFAULT_TIME_ZONE,
} from "./domain";

type ContextRequest = {
  usuarioId: string;
  area: BookingArea | null;
  semanaInicio: DateKey;
  ahora: Date;
};

export type CancellationActor =
  | { userId: string; tipo: "PACIENTE" }
  | { userId: string; tipo: "PERSONAL" }
  | { userId: string; tipo: "CENTRO" };

export type ActorAuthorization = {
  activo: boolean;
  rol: BookingUser["rol"];
  rolPersonal: "SECRETARIA" | "DUENO" | null;
};

export type ReservationCreateInput = {
  userId: string;
  packId: string;
  area: BookingArea;
  categoriaId: string;
  fechaHoraInicio: Date;
  bloques: number;
  nivelPilates: BookingUser["nivelPilates"];
  creadaPorId: string;
};

export interface BookingTransaction {
  lockResources(keys: string[]): Promise<void>;
  loadContext(request: ContextRequest): Promise<BookingContext>;
  findReservation(id: string): Promise<BookingReservation | null>;
  createReservation(input: ReservationCreateInput): Promise<BookingReservation>;
  updateReservation(
    id: string,
    input: Pick<
      ReservationCreateInput,
      "fechaHoraInicio" | "bloques" | "nivelPilates"
    >,
  ): Promise<BookingReservation>;
  setReservationState(id: string, state: ReservationState): Promise<void>;
  cancelReservationsForCenter(ids: string[]): Promise<void>;
  createDayClosure(date: DateKey, reason: string): Promise<void>;
  findActiveReservationsInRange(
    start: Date,
    endExclusive: Date,
  ): Promise<BookingReservation[]>;
  hasClosureOverlap(from: DateKey, through: DateKey): Promise<boolean>;
  createDateRangeClosure(
    from: DateKey,
    through: DateKey,
    reason: string,
  ): Promise<string>;
  linkClosureReservations(
    closureId: string,
    reservationIds: string[],
  ): Promise<void>;
  hasPendingClosureReservation(reservationId: string): Promise<boolean>;
  markClosureReservationRebooked(reservationId: string): Promise<void>;
  writeAudit(
    actorId: string,
    action: string,
    detail: Record<string, string | number | boolean>,
  ): Promise<void>;
  getActorAuthorization(actorId: string): Promise<ActorAuthorization | null>;
}

export interface BookingRepository {
  loadContext(request: ContextRequest): Promise<BookingContext>;
  transaction<T>(
    work: (transaction: BookingTransaction) => Promise<T>,
  ): Promise<T>;
}

export type CancellationResult = {
  reservaId: string;
  estado: ReservationState;
  claseDevuelta: boolean;
};

export type DayClosureResult = {
  fecha: DateKey;
  motivo: string;
  afectados: {
    reservaId: string;
    usuarioId: string;
    categoriaId: string;
    area: BookingArea;
    inicio: Date;
    bloques: number;
    reprogramarHasta: DateKey;
  }[];
};

export type ClosureRangeResult = {
  cierreId: string;
  desde: DateKey;
  hasta: DateKey;
  motivo: string;
  afectados: DayClosureResult["afectados"];
};

export type AreaBalance = {
  area: BookingArea;
  clasesRestantes: number;
  clasesUsadas: number;
  packs: {
    packId: string;
    clasesRestantes: number;
    clasesUsadas: number;
    fechaVencimiento: DateKey;
    vencido: boolean;
  }[];
};

function assertAuthorizedPatient(
  authorization: ActorAuthorization | null,
  userId: string,
) {
  if (!authorization?.activo || authorization.rol !== "PACIENTE") {
    throw new BookingRuleError(
      "USER_NOT_ALLOWED",
      "Solo una cuenta paciente activa puede reservar.",
    );
  }
  if (authorization.rol !== "PACIENTE" || userId.length === 0) {
    throw new BookingRuleError(
      "USER_NOT_ALLOWED",
      "La cuenta no puede reservar.",
    );
  }
}

function assertAuthorizedStaff(
  authorization: ActorAuthorization | null,
  ownerOnly = false,
) {
  if (
    !authorization?.activo ||
    authorization.rolPersonal === null ||
    (ownerOnly && authorization.rolPersonal !== "DUENO")
  ) {
    throw new BookingRuleError(
      ownerOnly ? "OWNER_REQUIRED" : "ACTOR_NOT_ALLOWED",
      ownerOnly
        ? "Solo el dueño puede cerrar un día."
        : "Solo el personal autorizado puede realizar esta acción.",
    );
  }
}

function dateLock(date: DateKey) {
  return `reservas:fecha:${date}`;
}

function userLock(userId: string) {
  return `reservas:usuario:${userId}`;
}

function datesInRange(from: DateKey, through: DateKey) {
  const dates: DateKey[] = [];
  for (let date = from; date <= through; date = addDays(date, 1)) {
    dates.push(date);
  }
  return dates;
}

export function createReservationService(
  repository: BookingRepository,
  clock: () => Date = () => new Date(),
) {
  async function obtenerDisponibilidad(
    area: BookingArea,
    fechaInicioSemana: DateKey | Date,
    usuario: BookingUser,
  ) {
    const ahora = clock();
    const semanaInicio = toDateKey(fechaInicioSemana);
    const context = await repository.loadContext({
      usuarioId: usuario.id,
      area,
      semanaInicio,
      ahora,
    });
    return calcularDisponibilidad(area, semanaInicio, context.usuario, context);
  }

  async function reservar(
    usuario: Pick<BookingUser, "id">,
    categoria: { id: string },
    inicio: Date,
  ) {
    const ahora = clock();
    return repository.transaction(async (transaction) => {
      const date = localDateKey(inicio, DEFAULT_TIME_ZONE);
      await transaction.lockResources([
        dateLock(date),
        userLock(usuario.id),
      ]);

      const authorization = await transaction.getActorAuthorization(usuario.id);
      assertAuthorizedPatient(authorization, usuario.id);

      const context = await transaction.loadContext({
        usuarioId: usuario.id,
        area: null,
        semanaInicio: startOfWeek(date),
        ahora,
      });
      const {
        categoria: persistedCategory,
        pack,
        bloques,
        nivelPilates,
      } = validarReserva(context, categoria.id, inicio);
      const reservation = await transaction.createReservation({
        userId: usuario.id,
        packId: pack.id,
        area: persistedCategory.area,
        categoriaId: persistedCategory.id,
        fechaHoraInicio: inicio,
        bloques,
        nivelPilates,
        creadaPorId: usuario.id,
      });
      await transaction.writeAudit(usuario.id, "RESERVA_CREADA", {
        reservaId: reservation.id,
        area: persistedCategory.area,
        categoriaId: persistedCategory.id,
      });
      return reservation;
    });
  }

  async function reservarComoPersonal(
    paciente: Pick<BookingUser, "id">,
    categoria: { id: string },
    inicio: Date,
    actor: { userId: string },
  ) {
    const ahora = clock();
    return repository.transaction(async (transaction) => {
      const date = localDateKey(inicio, DEFAULT_TIME_ZONE);
      await transaction.lockResources([dateLock(date), userLock(paciente.id)]);
      assertAuthorizedStaff(
        await transaction.getActorAuthorization(actor.userId),
      );

      const context = await transaction.loadContext({
        usuarioId: paciente.id,
        area: null,
        semanaInicio: startOfWeek(date),
        ahora,
      });
      const validated = validarReserva(context, categoria.id, inicio);
      const reservation = await transaction.createReservation({
        userId: paciente.id,
        packId: validated.pack.id,
        area: validated.categoria.area,
        categoriaId: validated.categoria.id,
        fechaHoraInicio: inicio,
        bloques: validated.bloques,
        nivelPilates: validated.nivelPilates,
        creadaPorId: actor.userId,
      });
      await transaction.writeAudit(actor.userId, "RESERVA_CREADA_POR_PERSONAL", {
        reservaId: reservation.id,
        pacienteId: paciente.id,
        area: validated.categoria.area,
        categoriaId: validated.categoria.id,
      });
      return reservation;
    });
  }

  async function cancelar(
    reserva: { id: string },
    actor: CancellationActor,
  ): Promise<CancellationResult> {
    const ahora = clock();
    return repository.transaction(async (transaction) => {
      const initial = await transaction.findReservation(reserva.id);
      if (!initial) {
        throw new BookingRuleError(
          "RESERVATION_NOT_FOUND",
          "No encontramos la reserva.",
        );
      }

      const date = localDateKey(initial.fechaHoraInicio, DEFAULT_TIME_ZONE);
      await transaction.lockResources([
        dateLock(date),
        userLock(initial.userId),
      ]);

      const current = await transaction.findReservation(reserva.id);
      if (!current) {
        throw new BookingRuleError(
          "RESERVATION_NOT_FOUND",
          "No encontramos la reserva.",
        );
      }
      if (current.estado !== "RESERVADA") {
        throw new BookingRuleError(
          "RESERVATION_NOT_ACTIVE",
          "La reserva ya no está activa.",
        );
      }

      const actorAuthorization = await transaction.getActorAuthorization(
        actor.userId,
      );
      let nextState: ReservationState;
      if (actor.tipo === "PACIENTE") {
        assertAuthorizedPatient(actorAuthorization, actor.userId);
        if (actor.userId !== current.userId) {
          throw new BookingRuleError(
            "NOT_RESERVATION_OWNER",
            "Solo podés cancelar tus propias reservas.",
          );
        }

        const context = await transaction.loadContext({
          usuarioId: current.userId,
          area: current.area,
          semanaInicio: startOfWeek(date),
          ahora,
        });
        const hoursUntilStart =
          (current.fechaHoraInicio.getTime() - ahora.getTime()) / 3_600_000;
        if (hoursUntilStart <= context.configuracion.horasLimiteCancelacion) {
          throw new BookingRuleError(
            "CANCELLATION_TOO_LATE",
            "Ya pasó el plazo para cancelar esta reserva.",
          );
        }
        nextState = "CANCELADA_PACIENTE";
      } else {
        assertAuthorizedStaff(actorAuthorization);
        nextState =
          actor.tipo === "CENTRO" ? "CANCELADA_CENTRO" : "CANCELADA_PERSONAL";
      }

      await transaction.setReservationState(current.id, nextState);
      await transaction.writeAudit(actor.userId, "RESERVA_CANCELADA", {
        reservaId: current.id,
        estado: nextState,
      });

      return {
        reservaId: current.id,
        estado: nextState,
        claseDevuelta:
          nextState === "CANCELADA_PACIENTE" ||
          nextState === "CANCELADA_CENTRO",
      };
    });
  }

  async function marcarAsistencia(
    reserva: { id: string },
    estado: Extract<ReservationState, "ASISTIO" | "AUSENTE">,
    actor: { userId: string },
  ) {
    return repository.transaction(async (transaction) => {
      const initial = await transaction.findReservation(reserva.id);
      if (!initial) {
        throw new BookingRuleError(
          "RESERVATION_NOT_FOUND",
          "No encontramos la reserva.",
        );
      }

      const date = localDateKey(
        initial.fechaHoraInicio,
        DEFAULT_TIME_ZONE,
      );
      await transaction.lockResources([
        dateLock(date),
        userLock(initial.userId),
      ]);
      assertAuthorizedStaff(
        await transaction.getActorAuthorization(actor.userId),
      );

      const current = await transaction.findReservation(reserva.id);
      if (!current || current.estado !== "RESERVADA") {
        throw new BookingRuleError(
          "RESERVATION_NOT_ACTIVE",
          "La reserva ya no está activa.",
        );
      }

      await transaction.setReservationState(current.id, estado);
      await transaction.writeAudit(actor.userId, "ASISTENCIA_MARCADA", {
        reservaId: current.id,
        estado,
      });
      return { reservaId: current.id, estado };
    });
  }

  async function reprogramar(
    reserva: { id: string },
    nuevoInicio: Date,
    actor: { userId: string },
  ) {
    const ahora = clock();
    return repository.transaction(async (transaction) => {
      const initial = await transaction.findReservation(reserva.id);
      if (!initial) {
        throw new BookingRuleError(
          "RESERVATION_NOT_FOUND",
          "No encontramos la reserva.",
        );
      }
      if (initial.estado !== "RESERVADA") {
        throw new BookingRuleError(
          "RESERVATION_NOT_ACTIVE",
          "Solo podés reprogramar una reserva activa.",
        );
      }

      const oldDate = localDateKey(
        initial.fechaHoraInicio,
        DEFAULT_TIME_ZONE,
      );
      const newDate = localDateKey(nuevoInicio, DEFAULT_TIME_ZONE);
      const weekStart = startOfWeek(oldDate);
      if (startOfWeek(newDate) !== weekStart) {
        throw new BookingRuleError(
          "RESCHEDULE_OUTSIDE_WEEK",
          "Solo podés reprogramar dentro de la misma semana.",
        );
      }

      const dateLocks = [...new Set([oldDate, newDate])]
        .sort()
        .map(dateLock);
      await transaction.lockResources([
        ...dateLocks,
        userLock(initial.userId),
      ]);
      assertAuthorizedStaff(
        await transaction.getActorAuthorization(actor.userId),
      );

      const current = await transaction.findReservation(reserva.id);
      if (!current || current.estado !== "RESERVADA") {
        throw new BookingRuleError(
          "RESERVATION_NOT_ACTIVE",
          "La reserva ya no está activa.",
        );
      }
      if (
        current.fechaHoraInicio.getTime() !==
        initial.fechaHoraInicio.getTime()
      ) {
        throw new BookingRuleError(
          "RESERVATION_CHANGED",
          "El turno cambió mientras lo estabas reprogramando. Actualizá la agenda.",
        );
      }

      const context = await transaction.loadContext({
        usuarioId: current.userId,
        area: null,
        semanaInicio: weekStart,
        ahora,
      });
      const contextWithoutCurrent = {
        ...context,
        packs: context.packs.filter((pack) => pack.id === current.packId),
        reservasUsuario: context.reservasUsuario.filter(
          (item) => item.id !== current.id,
        ),
        reservasSemana: context.reservasSemana.filter(
          (item) => item.id !== current.id,
        ),
      };
      const validated = validarReserva(
        contextWithoutCurrent,
        current.categoriaId,
        nuevoInicio,
      );
      const updated = await transaction.updateReservation(current.id, {
        fechaHoraInicio: nuevoInicio,
        bloques: validated.bloques,
        nivelPilates: validated.nivelPilates,
      });
      await transaction.writeAudit(actor.userId, "RESERVA_REPROGRAMADA", {
        reservaId: current.id,
        desde: current.fechaHoraInicio.toISOString(),
        hasta: nuevoInicio.toISOString(),
      });
      return updated;
    });
  }

  async function reprogramarCierre(
    reserva: { id: string },
    nuevoInicio: Date,
    actor: { userId: string },
  ) {
    const ahora = clock();
    return repository.transaction(async (transaction) => {
      const initial = await transaction.findReservation(reserva.id);
      if (
        !initial ||
        initial.estado !== "CANCELADA_CENTRO" ||
        !(await transaction.hasPendingClosureReservation(initial.id))
      ) {
        throw new BookingRuleError(
          "CLOSURE_RESERVATION_NOT_PENDING",
          "Este turno no está pendiente de reprogramación por un cierre.",
        );
      }

      const oldDate = localDateKey(initial.fechaHoraInicio, DEFAULT_TIME_ZONE);
      const newDate = localDateKey(nuevoInicio, DEFAULT_TIME_ZONE);
      const weekStart = startOfWeek(oldDate);
      if (startOfWeek(newDate) !== weekStart) {
        throw new BookingRuleError(
          "RESCHEDULE_OUTSIDE_WEEK",
          "Solo podés reprogramar dentro de la misma semana.",
        );
      }

      await transaction.lockResources(
        [...new Set([oldDate, newDate])]
          .sort()
          .map(dateLock)
          .concat(userLock(initial.userId)),
      );
      assertAuthorizedStaff(
        await transaction.getActorAuthorization(actor.userId),
        true,
      );

      const current = await transaction.findReservation(reserva.id);
      if (
        !current ||
        current.estado !== "CANCELADA_CENTRO" ||
        !(await transaction.hasPendingClosureReservation(current.id))
      ) {
        throw new BookingRuleError(
          "CLOSURE_RESERVATION_NOT_PENDING",
          "Este turno ya fue reprogramado o no está pendiente.",
        );
      }

      const context = await transaction.loadContext({
        usuarioId: current.userId,
        area: null,
        semanaInicio: weekStart,
        ahora,
      });
      const contextWithoutCurrent = {
        ...context,
        packs: context.packs.filter((pack) => pack.id === current.packId),
        reservasUsuario: context.reservasUsuario.filter(
          (item) => item.id !== current.id,
        ),
        reservasSemana: context.reservasSemana.filter(
          (item) => item.id !== current.id,
        ),
      };
      const validated = validarReserva(
        contextWithoutCurrent,
        current.categoriaId,
        nuevoInicio,
      );
      const updated = await transaction.updateReservation(current.id, {
        fechaHoraInicio: nuevoInicio,
        bloques: validated.bloques,
        nivelPilates: validated.nivelPilates,
      });
      await transaction.setReservationState(current.id, "RESERVADA");
      await transaction.markClosureReservationRebooked(current.id);
      await transaction.writeAudit(
        actor.userId,
        "RESERVA_REPROGRAMADA_TRAS_CIERRE",
        {
          reservaId: current.id,
          desde: current.fechaHoraInicio.toISOString(),
          hasta: nuevoInicio.toISOString(),
        },
      );
      return updated;
    });
  }

  async function cerrarRango(
    desde: DateKey | Date,
    hasta: DateKey | Date,
    motivo: string,
    actor: { userId: string },
  ): Promise<ClosureRangeResult> {
    const from = toDateKey(desde);
    const through = toDateKey(hasta);
    const reason = motivo.trim();
    if (through < from) {
      throw new BookingRuleError(
        "INVALID_CLOSURE_RANGE",
        "La fecha final no puede ser anterior a la inicial.",
      );
    }
    if (!reason || reason.length > 240) {
      throw new BookingRuleError(
        "INVALID_CLOSURE_REASON",
        "Indicá un motivo de hasta 240 caracteres.",
      );
    }

    const days = datesInRange(from, through);
    const start = localDateTimeToInstant(from, "00:00", DEFAULT_TIME_ZONE);
    const endExclusive = localDateTimeToInstant(
      addDays(through, 1),
      "00:00",
      DEFAULT_TIME_ZONE,
    );
    return repository.transaction(async (transaction) => {
      await transaction.lockResources(days.map(dateLock));
      assertAuthorizedStaff(
        await transaction.getActorAuthorization(actor.userId),
        true,
      );
      if (await transaction.hasClosureOverlap(from, through)) {
        throw new BookingRuleError(
          "CLOSURE_RANGE_OVERLAP",
          "El rango se superpone con días que ya están marcados sin actividad.",
        );
      }

      let affected = await transaction.findActiveReservationsInRange(
        start,
        endExclusive,
      );
      const affectedUsers = [...new Set(affected.map((item) => item.userId))].sort();
      if (affectedUsers.length) {
        await transaction.lockResources(affectedUsers.map(userLock));
        affected = await transaction.findActiveReservationsInRange(
          start,
          endExclusive,
        );
      }

      const closureId = await transaction.createDateRangeClosure(
        from,
        through,
        reason,
      );
      const reservationIds = affected.map((reservation) => reservation.id);
      await transaction.cancelReservationsForCenter(reservationIds);
      await transaction.linkClosureReservations(closureId, reservationIds);
      await transaction.writeAudit(actor.userId, "RANGO_DIAS_CERRADO", {
        desde: from,
        hasta: through,
        motivo: reason,
        reservasAfectadas: affected.length,
      });

      return {
        cierreId: closureId,
        desde: from,
        hasta: through,
        motivo: reason,
        afectados: affected.map((reservation) => ({
          reservaId: reservation.id,
          usuarioId: reservation.userId,
          categoriaId: reservation.categoriaId,
          area: reservation.area,
          inicio: reservation.fechaHoraInicio,
          bloques: reservation.bloques,
          reprogramarHasta: addDays(
            startOfWeek(
              localDateKey(reservation.fechaHoraInicio, DEFAULT_TIME_ZONE),
            ),
            5,
          ),
        })),
      };
    });
  }

  async function cerrarDia(
    fecha: DateKey | Date,
    motivo: string,
    actor: { userId: string },
  ): Promise<DayClosureResult> {
    const date = toDateKey(fecha);
    const reason = motivo.trim();
    if (!reason || reason.length > 240) {
      throw new BookingRuleError(
        "INVALID_CLOSURE_REASON",
        "Indicá un motivo de hasta 240 caracteres.",
      );
    }

    const ahora = clock();
    return repository.transaction(async (transaction) => {
      await transaction.lockResources([dateLock(date)]);
      const authorization = await transaction.getActorAuthorization(
        actor.userId,
      );
      assertAuthorizedStaff(authorization, true);

      const request: ContextRequest = {
        usuarioId: actor.userId,
        area: null,
        semanaInicio: startOfWeek(date),
        ahora,
      };
      let context = await transaction.loadContext(request);
      const alreadyClosed = context.cierres.some(
        (closure) =>
          closure.franjas.length === 0 &&
          date >= closure.fechaDesde &&
          date <= (closure.fechaHasta ?? closure.fechaDesde),
      );
      if (alreadyClosed) {
        throw new BookingRuleError(
          "DAY_ALREADY_CLOSED",
          "Ese día ya figura sin actividad.",
        );
      }

      const affectedUsers = [
        ...new Set(
          context.reservasSemana
            .filter(
              (reservation) =>
                reservation.estado === "RESERVADA" &&
                localDateKey(
                  reservation.fechaHoraInicio,
                  context.configuracion.zonaHoraria,
                ) === date,
            )
            .map((reservation) => reservation.userId),
        ),
      ].sort();
      if (affectedUsers.length) {
        await transaction.lockResources(affectedUsers.map(userLock));
        context = await transaction.loadContext(request);
      }

      const affected = context.reservasSemana.filter(
        (reservation) =>
          reservation.estado === "RESERVADA" &&
          localDateKey(
            reservation.fechaHoraInicio,
            context.configuracion.zonaHoraria,
          ) === date,
      );

      await transaction.createDayClosure(date, reason);
      await transaction.cancelReservationsForCenter(
        affected.map((reservation) => reservation.id),
      );
      await transaction.writeAudit(actor.userId, "DIA_CERRADO", {
        fecha: date,
        motivo: reason,
        reservasAfectadas: affected.length,
      });

      return {
        fecha: date,
        motivo: reason,
        afectados: affected.map((reservation) => ({
          reservaId: reservation.id,
          usuarioId: reservation.userId,
          categoriaId: reservation.categoriaId,
          area: reservation.area,
          inicio: reservation.fechaHoraInicio,
          bloques: reservation.bloques,
          reprogramarHasta: addDays(startOfWeek(date), 5),
        })),
      };
    });
  }

  async function saldoPorArea(
    usuario: Pick<BookingUser, "id">,
  ): Promise<AreaBalance[]> {
    const ahora = clock();
    const today = localDateKey(ahora, DEFAULT_TIME_ZONE);
    const context = await repository.loadContext({
      usuarioId: usuario.id,
      area: null,
      semanaInicio: startOfWeek(today),
      ahora,
    });

    return (["KINESIOLOGIA", "PILATES"] as const).map((area) => {
      const packs = context.packs.filter((pack) => pack.area === area);
      const balances = packs.map((pack) => {
        const used = classesUsed(pack.id, context.reservasUsuario);
        return {
          packId: pack.id,
          clasesRestantes: remainingClasses(
            pack,
            context.reservasUsuario,
            today,
          ),
          clasesUsadas: used,
          fechaVencimiento: pack.fechaVencimiento,
          vencido: pack.fechaVencimiento < today,
        };
      });

      return {
        area,
        clasesRestantes: balances.reduce(
          (total, pack) => total + pack.clasesRestantes,
          0,
        ),
        clasesUsadas: balances.reduce(
          (total, pack) => total + pack.clasesUsadas,
          0,
        ),
        packs: balances,
      };
    });
  }

  function abrirSemanaSiguiente(
    configuracion: Pick<
      BookingConfig,
      "horaAperturaSemana" | "zonaHoraria"
    >,
    ahora = clock(),
  ) {
    return openNextWeek(ahora, configuracion);
  }

  return {
    obtenerDisponibilidad,
    reservar,
    reservarComoPersonal,
    cancelar,
    marcarAsistencia,
    reprogramar,
    cerrarDia,
    reprogramarCierre,
    cerrarRango,
    saldoPorArea,
    abrirSemanaSiguiente,
  };
}

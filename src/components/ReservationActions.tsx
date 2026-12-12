"use client";

import { useActionState } from "react";
import {
  cancelReservationFromCalendarAction,
  markReservationAttendanceAction,
  rescheduleReservationAction,
  type AdminMutationState,
} from "@/app/admin/actions";
import type { ReservationState } from "@/lib/reservations/domain";
import AdminMutationMessage from "@/components/AdminMutationMessage";
import styles from "@/app/admin/admin.module.css";

const initialState: AdminMutationState = {
  status: "idle",
  message: "",
};

export default function ReservationActions({
  reservationId,
  state,
  rescheduleOptions,
  returnTo,
}: {
  reservationId: string;
  state: ReservationState;
  rescheduleOptions: { fechaHoraInicio: string; label: string }[];
  returnTo: string;
}) {
  const [attendanceState, attendanceAction, marking] = useActionState(
    markReservationAttendanceAction,
    initialState,
  );
  const [cancelState, cancelAction, cancelling] = useActionState(
    cancelReservationFromCalendarAction,
    initialState,
  );
  const [rescheduleState, rescheduleAction, rescheduling] = useActionState(
    rescheduleReservationAction,
    initialState,
  );
  const isActive = state === "RESERVADA";

  return (
    <div className={styles.stack}>
      {isActive ? (
        <form action={attendanceAction} className={styles.calendarPersonActions}>
            <input name="reservaId" type="hidden" value={reservationId} />
            <button
              className={styles.secondaryButton}
              disabled={marking}
              name="estado"
              type="submit"
              value="ASISTIO"
            >
              {marking ? "Guardando…" : "Asistió"}
            </button>
            <button
              className={styles.secondaryButton}
              disabled={marking}
              name="estado"
              type="submit"
              value="AUSENTE"
            >
              Faltó
            </button>
        </form>
      ) : (
        <span className={styles.statusPill}>
          {state === "ASISTIO"
            ? "Asistió"
            : state === "AUSENTE"
              ? "Faltó"
              : state === "CANCELADA_PERSONAL"
                ? "Canceló el personal"
                : state === "CANCELADA_CENTRO"
                  ? "Canceló el centro"
                  : "Canceló el paciente"}
        </span>
      )}

      {isActive ? (
        <>
          <form action={cancelAction}>
            <input name="reservaId" type="hidden" value={reservationId} />
            <button
              className={styles.secondaryButton}
              disabled={cancelling}
              type="submit"
            >
              {cancelling ? "Cancelando…" : "Cancelar"}
            </button>
          </form>

          {rescheduleOptions.length ? (
            <form
              action={rescheduleAction}
              className={styles.calendarPersonActions}
            >
              <input name="reservaId" type="hidden" value={reservationId} />
              <input name="returnTo" type="hidden" value={returnTo} />
              <label className={styles.field}>
                Reprogramar en esta semana
                <select name="inicio" required>
                  {rescheduleOptions.map((option) => (
                    <option
                      key={option.fechaHoraInicio}
                      value={option.fechaHoraInicio}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className={styles.secondaryButton}
                disabled={rescheduling}
                type="submit"
              >
                {rescheduling ? "Reprogramando…" : "Reprogramar"}
              </button>
            </form>
          ) : (
            <p className={styles.fieldHint}>
              No hay otros horarios configurados para reprogramar este turno.
            </p>
          )}
        </>
      ) : null}
      <AdminMutationMessage state={attendanceState} />
      <AdminMutationMessage state={cancelState} />
      <AdminMutationMessage state={rescheduleState} />
    </div>
  );
}

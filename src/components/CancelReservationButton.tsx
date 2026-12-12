"use client";

import { useActionState } from "react";
import {
  cancelReservationAction,
  type ReservationActionState,
} from "@/app/reservar/actions";
import styles from "@/app/patient.module.css";

const initialState: ReservationActionState = {
  status: "idle",
  message: "",
};

export default function CancelReservationButton({
  reservationId,
}: {
  reservationId: string;
}) {
  const [state, formAction, pending] = useActionState(
    cancelReservationAction,
    initialState,
  );

  return (
    <div className={styles.formStack}>
      <form action={formAction}>
        <input name="reservaId" type="hidden" value={reservationId} />
        <button
          className={styles.secondaryButton}
          disabled={pending || state.status === "success"}
          type="submit"
        >
          {pending ? "Cancelando…" : state.status === "success" ? "Cancelado" : "Cancelar turno"}
        </button>
      </form>
      {state.message ? (
        <p
          aria-live="polite"
          className={`${styles.liveMessage} ${
            state.status === "error" ? styles.error : styles.success
          }`}
          role={state.status === "error" ? "alert" : "status"}
        >
          {state.message}
        </p>
      ) : null}
    </div>
  );
}

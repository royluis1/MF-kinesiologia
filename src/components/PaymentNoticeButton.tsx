"use client";

import { useActionState } from "react";
import {
  notifyPaymentAction,
  type PaymentNoticeActionState,
} from "@/app/perfil/actions";
import styles from "@/app/patient.module.css";

export default function PaymentNoticeButton({
  alreadyPending,
}: {
  alreadyPending: boolean;
}) {
  const initialState: PaymentNoticeActionState = {
    status: alreadyPending ? "success" : "idle",
    message: alreadyPending
      ? "Ya hay un aviso pendiente para secretaría."
      : "",
  };
  const [state, formAction, pending] = useActionState(
    notifyPaymentAction,
    initialState,
  );
  const sent = state.status === "success";

  return (
    <div className={styles.formStack}>
      <form action={formAction}>
        <button
          className={styles.primaryButton}
          disabled={pending || sent}
          type="submit"
        >
          {sent ? "Aviso enviado" : pending ? "Enviando…" : "Ya pagué"}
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

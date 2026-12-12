"use client";

import { useActionState } from "react";
import {
  markPaymentNoticeReviewed,
  type PaymentNoticeReviewState,
} from "@/app/admin/actions";
import styles from "@/app/admin/admin.module.css";

const initialState: PaymentNoticeReviewState = {
  status: "idle",
  message: "",
};

export default function MarkPaymentNoticeButton({
  noticeId,
}: {
  noticeId: string;
}) {
  const [state, formAction, pending] = useActionState(
    markPaymentNoticeReviewed,
    initialState,
  );

  return (
    <div>
      <form action={formAction}>
        <input name="avisoId" type="hidden" value={noticeId} />
        <button
          className={styles.secondaryButton}
          disabled={pending || state.status === "success"}
          type="submit"
        >
          {pending ? "Actualizando…" : "Marcar revisado"}
        </button>
      </form>
      {state.message ? (
        <p
          aria-live="polite"
          role={state.status === "error" ? "alert" : "status"}
        >
          {state.message}
        </p>
      ) : null}
    </div>
  );
}

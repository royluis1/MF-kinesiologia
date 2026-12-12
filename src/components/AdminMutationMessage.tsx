import type { AdminMutationState } from "@/app/admin/actions";
import styles from "@/app/admin/admin.module.css";

export default function AdminMutationMessage({
  state,
}: {
  state: AdminMutationState;
}) {
  if (!state.message) return null;
  return (
    <p
      aria-live="polite"
      className={`${styles.formMessage} ${
        state.status === "error"
          ? styles.errorMessage
          : state.status === "success"
            ? styles.successMessage
            : ""
      }`}
      role={state.status === "error" ? "alert" : "status"}
    >
      {state.message}
    </p>
  );
}

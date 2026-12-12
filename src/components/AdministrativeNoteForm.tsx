"use client";

import { useActionState } from "react";
import {
  saveAdministrativeNoteAction,
  type AdminMutationState,
} from "@/app/admin/actions";
import AdminMutationMessage from "@/components/AdminMutationMessage";
import styles from "@/app/admin/admin.module.css";

const initialState: AdminMutationState = {
  status: "idle",
  message: "",
};

export default function AdministrativeNoteForm({
  patientId,
  note,
}: {
  patientId: string;
  note: string;
}) {
  const [state, formAction, pending] = useActionState(
    saveAdministrativeNoteAction,
    initialState,
  );

  return (
    <form action={formAction} className={styles.card}>
      <h2>Notas administrativas</h2>
      <p className={styles.fieldHint}>
        No cargues información clínica. Máximo 2000 caracteres.
      </p>
      <input name="pacienteId" type="hidden" value={patientId} />
      <label className={styles.field}>
        Nota
        <textarea defaultValue={note} maxLength={2000} name="nota" />
      </label>
      <button className={styles.primaryButton} disabled={pending} type="submit">
        {pending ? "Guardando…" : "Guardar nota"}
      </button>
      <AdminMutationMessage state={state} />
    </form>
  );
}

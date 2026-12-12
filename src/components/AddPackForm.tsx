"use client";

import { useActionState } from "react";
import {
  createPackAction,
  type AdminMutationState,
} from "@/app/admin/actions";
import AdminMutationMessage from "@/components/AdminMutationMessage";
import styles from "@/app/admin/admin.module.css";

const initialState: AdminMutationState = {
  status: "idle",
  message: "",
};

export default function AddPackForm({
  patientId,
  today,
}: {
  patientId: string;
  today: string;
}) {
  const [state, formAction, pending] = useActionState(
    createPackAction,
    initialState,
  );

  return (
    <form action={formAction} className={styles.card}>
      <h2>Agregar pack</h2>
      <input name="pacienteId" type="hidden" value={patientId} />
      <div className={styles.formRow}>
        <label className={styles.field}>
          Área
          <select defaultValue="KINESIOLOGIA" name="area">
            <option value="KINESIOLOGIA">Kinesiología</option>
            <option value="PILATES">Pilates</option>
          </select>
        </label>
        <label className={styles.field}>
          Fecha de pago
          <input defaultValue={today} name="fechaPago" required type="date" />
        </label>
        <label className={styles.field}>
          Cantidad de clases
          <input min={1} name="clasesTotales" required type="number" />
        </label>
        <label className={styles.field}>
          Clases por semana
          <input min={1} name="clasesPorSemana" required type="number" />
        </label>
        <label className={styles.field}>
          Forma de pago
          <input maxLength={40} name="formaPago" required />
        </label>
      </div>
      <p className={styles.fieldHint}>
        El vencimiento se calcula automáticamente: fecha de pago + 30 días.
        Desde acá no se extienden packs vencidos.
      </p>
      <button className={styles.primaryButton} disabled={pending} type="submit">
        {pending ? "Guardando…" : "Agregar pack"}
      </button>
      <AdminMutationMessage state={state} />
    </form>
  );
}

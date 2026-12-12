"use client";

import { useActionState } from "react";
import {
  createPatientAction,
  type AdminMutationState,
} from "@/app/admin/actions";
import AdminMutationMessage from "@/components/AdminMutationMessage";
import styles from "@/app/admin/admin.module.css";

const initialState: AdminMutationState = {
  status: "idle",
  message: "",
};

export default function CreatePatientForm() {
  const [state, formAction, pending] = useActionState(
    createPatientAction,
    initialState,
  );

  return (
    <form action={formAction} className={styles.card}>
      <h2>Crear paciente sin cuenta</h2>
      <p className={styles.muted}>
        Se crea una ficha sin correo ni acceso web. Después podés buscarla y
        agregarla a un turno.
      </p>
      <div className={styles.formRow}>
        <label className={styles.field}>
          Nombre y apellido
          <input autoComplete="name" maxLength={150} name="nombre" required />
        </label>
        <label className={styles.field}>
          Celular
          <input
            autoComplete="tel"
            maxLength={30}
            name="celular"
            required
            type="tel"
          />
        </label>
      </div>
      <button className={styles.primaryButton} disabled={pending} type="submit">
        {pending ? "Creando…" : "Crear paciente"}
      </button>
      <AdminMutationMessage state={state} />
    </form>
  );
}

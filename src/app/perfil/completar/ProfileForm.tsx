"use client";

import { useActionState } from "react";
import { savePatientProfile, type ProfileFormState } from "./actions";
import styles from "@/app/auth.module.css";

export default function ProfileForm({
  nombre,
  celular,
  callbackUrl,
}: {
  nombre: string;
  celular: string;
  callbackUrl: string;
}) {
  const [state, formAction, pending] = useActionState<
    ProfileFormState,
    FormData
  >(savePatientProfile, {});

  return (
    <form className={styles.form} action={formAction}>
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <label className={styles.field}>
        Nombre y apellido
        <input
          autoComplete="name"
          defaultValue={nombre}
          maxLength={150}
          name="nombre"
          required
        />
      </label>
      <label className={styles.field}>
        Celular
        <input
          autoComplete="tel"
          defaultValue={celular}
          maxLength={30}
          minLength={6}
          name="celular"
          required
          type="tel"
        />
      </label>
      {state.error ? (
        <p className={styles.error} role="alert">
          {state.error}
        </p>
      ) : null}
      <button className={styles.button} disabled={pending} type="submit">
        {pending ? "Guardando..." : "Guardar mis datos"}
      </button>
    </form>
  );
}

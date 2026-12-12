"use client";

import { useState, useActionState } from "react";
import {
  createReservationForPatientAction,
  type AdminMutationState,
} from "@/app/admin/actions";
import type { StaffBookingCategory } from "@/lib/admin-calendar";
import AdminMutationMessage from "@/components/AdminMutationMessage";
import styles from "@/app/admin/admin.module.css";

const initialState: AdminMutationState = {
  status: "idle",
  message: "",
};

export default function StaffReservationForm({
  patientId,
  patientName,
  categories,
  blockedMessage = "No hay turnos configurados para esta categoría.",
}: {
  patientId: string;
  patientName: string;
  categories: StaffBookingCategory[];
  blockedMessage?: string;
}) {
  const firstCategory = categories.find((category) => category.options.length);
  const [categoryId, setCategoryId] = useState(firstCategory?.id ?? "");
  const [inicio, setInicio] = useState(
    firstCategory?.options[0]?.fechaHoraInicio ?? "",
  );
  const [state, formAction, pending] = useActionState(
    createReservationForPatientAction,
    initialState,
  );
  const selectedCategory = categories.find(
    (category) => category.id === categoryId,
  );

  if (!firstCategory) {
    return (
      <div className={styles.card}>
        <h2>Anotar a {patientName} en un turno</h2>
        <p className={styles.muted}>{blockedMessage}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className={styles.card}>
      <h2>Anotar a {patientName} en un turno</h2>
      <input name="pacienteId" type="hidden" value={patientId} />
      <div className={styles.formRow}>
        <label className={styles.field}>
          Categoría
          <select
            name="categoriaVisual"
            onChange={(event) => {
              const next = categories.find(
                (category) => category.id === event.target.value,
              );
              setCategoryId(event.target.value);
              setInicio(next?.options[0]?.fechaHoraInicio ?? "");
            }}
            value={categoryId}
          >
            {categories.map((category) => (
              <option
                disabled={!category.options.length}
                key={category.id}
                value={category.id}
              >
                {category.nombre}
                {!category.options.length
                  ? " · falta confirmar duración/camilla"
                  : ""}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          Día y horario
          <select
            disabled={!selectedCategory?.options.length}
            onChange={(event) => setInicio(event.target.value)}
            value={inicio}
          >
            {selectedCategory?.options.map((option) => (
              <option key={option.fechaHoraInicio} value={option.fechaHoraInicio}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <input name="categoriaId" type="hidden" value={categoryId} />
      <input name="inicio" type="hidden" value={inicio} />
      <button
        className={styles.primaryButton}
        disabled={!inicio || pending}
        type="submit"
      >
        {pending ? "Anotando…" : "Confirmar turno"}
      </button>
      <p className={styles.fieldHint}>
        Se verifican el pack, la disponibilidad y los cupos antes de confirmar.
      </p>
      <AdminMutationMessage state={state} />
    </form>
  );
}

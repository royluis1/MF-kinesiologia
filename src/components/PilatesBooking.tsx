"use client";

import { useActionState, useState } from "react";
import {
  createReservationAction,
  type ReservationActionState,
} from "@/app/reservar/actions";
import type {
  AvailabilitySlot,
  DateKey,
} from "@/lib/reservations/domain";
import styles from "@/app/patient.module.css";

const initialState: ReservationActionState = {
  status: "idle",
  message: "",
};
const TIME_ZONE = "America/Argentina/Buenos_Aires";

function getWeekDates(weekStart: DateKey) {
  const start = new Date(`${weekStart}T00:00:00.000Z`);
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });
}

function formatDay(date: DateKey) {
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00.000Z`));
}

function formatTime(instant: string) {
  return new Intl.DateTimeFormat("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  }).format(new Date(instant));
}

export default function PilatesBooking({
  slots,
  weekStart,
}: {
  slots: AvailabilitySlot[];
  weekStart: DateKey;
}) {
  const days = getWeekDates(weekStart);
  const [selectedDay, setSelectedDay] = useState<DateKey>(weekStart);
  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState(
    createReservationAction,
    initialState,
  );
  const daySlots = slots.filter((slot) => slot.fecha === selectedDay);
  const selectedSlot = daySlots.find((slot) => slot.inicio === selectedStart);

  return (
    <div className={styles.card}>
      <div>
        <h2 className={styles.sectionTitle}>Elegí el día</h2>
        <div aria-label="Días de la semana" className={styles.dayList}>
          {days.map((date) => (
            <button
              aria-pressed={selectedDay === date}
              className={`${styles.dayButton} ${
                selectedDay === date ? styles.selected : ""
              }`}
              key={date}
              onClick={() => {
                setSelectedDay(date);
                setSelectedStart(null);
              }}
              type="button"
            >
              {formatDay(date)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h2 className={styles.sectionTitle}>Turnos de tu nivel</h2>
        {daySlots.length ? (
          <div className={styles.slotList}>
            {daySlots.map((slot) => {
              const available = slot.estado === "DISPONIBLE";
              return (
                <button
                  aria-pressed={selectedStart === slot.inicio}
                  className={`${styles.slotButton} ${
                    selectedStart === slot.inicio ? styles.selected : ""
                  }`}
                  disabled={!available}
                  key={slot.inicio}
                  onClick={() => setSelectedStart(slot.inicio)}
                  type="button"
                >
                  <strong className={!available ? styles.unavailableTime : ""}>
                    {formatTime(slot.inicio)}
                  </strong>
                  {!available && (
                    <small>{slot.motivo ?? "No disponible"}</small>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <p className={styles.muted}>
            No hay turnos programados para tu nivel este día.
          </p>
        )}
      </div>

      <form action={formAction} className={styles.formStack}>
        <input name="returnTo" type="hidden" value="/reservar/pilates" />
        <input
          name="inicio"
          type="hidden"
          value={selectedSlot?.inicio ?? ""}
        />
        <input
          name="categoriaId"
          type="hidden"
          value={selectedSlot?.categoriaId ?? ""}
        />
        <button
          className={styles.confirmButton}
          disabled={
            !selectedSlot ||
            selectedSlot.estado !== "DISPONIBLE" ||
            pending
          }
          type="submit"
        >
          {pending ? "Reservando…" : "Confirmar turno"}
        </button>
        <p
          aria-live="polite"
          className={`${styles.liveMessage} ${
            state.status === "error" ? styles.error : styles.success
          }`}
          role={state.status === "error" ? "alert" : "status"}
        >
          {state.message}
        </p>
      </form>
    </div>
  );
}

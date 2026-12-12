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

type SlotGroup = {
  inicio: string;
  slots: AvailabilitySlot[];
};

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

function getGroups(slots: AvailabilitySlot[], date: DateKey): SlotGroup[] {
  const byStart = new Map<string, AvailabilitySlot[]>();
  for (const slot of slots) {
    if (slot.fecha !== date) continue;
    const group = byStart.get(slot.inicio) ?? [];
    group.push(slot);
    byStart.set(slot.inicio, group);
  }
  return [...byStart.entries()]
    .map(([inicio, groupSlots]) => ({ inicio, slots: groupSlots }))
    .sort((left, right) => left.inicio.localeCompare(right.inicio));
}

function uniqueReasons(slots: AvailabilitySlot[]) {
  return [...new Set(slots.map((slot) => slot.motivo).filter(Boolean))].join(" ");
}

export default function KinesiologyBooking({
  slots,
  weekStart,
}: {
  slots: AvailabilitySlot[];
  weekStart: DateKey;
}) {
  const days = getWeekDates(weekStart);
  const [selectedDay, setSelectedDay] = useState<DateKey>(weekStart);
  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [state, formAction, pending] = useActionState(
    createReservationAction,
    initialState,
  );
  const groups = getGroups(slots, selectedDay);
  const selectedGroup = groups.find((group) => group.inicio === selectedStart);
  const availableSlots =
    selectedGroup?.slots.filter((slot) => slot.estado === "DISPONIBLE") ?? [];
  const categoryIsAvailable = availableSlots.some(
    (slot) => slot.categoriaId === selectedCategory,
  );

  function chooseDay(date: DateKey) {
    setSelectedDay(date);
    setSelectedStart(null);
    setSelectedCategory("");
  }

  function chooseGroup(group: SlotGroup) {
    setSelectedStart(group.inicio);
    setSelectedCategory(
      group.slots.find((slot) => slot.estado === "DISPONIBLE")?.categoriaId ??
        "",
    );
  }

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
              onClick={() => chooseDay(date)}
              type="button"
            >
              {formatDay(date)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h2 className={styles.sectionTitle}>Elegí el horario</h2>
        {groups.length ? (
          <div className={styles.slotList}>
            {groups.map((group) => {
              const available = group.slots.some(
                (slot) => slot.estado === "DISPONIBLE",
              );
              const reason = uniqueReasons(group.slots);
              return (
                <button
                  aria-pressed={selectedStart === group.inicio}
                  className={`${styles.slotButton} ${
                    selectedStart === group.inicio ? styles.selected : ""
                  }`}
                  disabled={!available}
                  key={group.inicio}
                  onClick={() => chooseGroup(group)}
                  type="button"
                >
                  <strong className={!available ? styles.unavailableTime : ""}>
                    {formatTime(group.inicio)}
                  </strong>
                  {!available && <small>{reason}</small>}
                  {available &&
                    group.slots.some(
                      (slot) => slot.estado !== "DISPONIBLE",
                    ) && <small>Algunas categorías no tienen lugar.</small>}
                </button>
              );
            })}
          </div>
        ) : (
          <p className={styles.muted}>No hay horarios cargados para este día.</p>
        )}
      </div>

      {selectedGroup ? (
        <div>
          <h2 className={styles.sectionTitle}>Elegí la categoría</h2>
          <div className={styles.categoryChoices}>
            {selectedGroup.slots.map((slot) => {
              const available = slot.estado === "DISPONIBLE";
              return (
                <label className={styles.categoryChoice} key={slot.categoriaId}>
                  <input
                    checked={selectedCategory === slot.categoriaId}
                    disabled={!available}
                    name="category-choice"
                    onChange={() => setSelectedCategory(slot.categoriaId)}
                    type="radio"
                    value={slot.categoriaId}
                  />
                  <span className={!available ? styles.unavailableTime : ""}>
                    {slot.categoria}
                  </span>
                  {available ? null : (
                    <small className={styles.muted}>
                      {slot.motivo ?? "No disponible"}
                    </small>
                  )}
                </label>
              );
            })}
          </div>
        </div>
      ) : null}

      <form action={formAction} className={styles.formStack}>
        <input name="returnTo" type="hidden" value="/reservar/kinesiologia" />
        <input name="inicio" type="hidden" value={selectedStart ?? ""} />
        <input
          name="categoriaId"
          type="hidden"
          value={selectedCategory}
        />
        <button
          className={styles.confirmButton}
          disabled={!selectedStart || !categoryIsAvailable || pending}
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

"use client";

import { useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import {
  getArgentinaDateSnapshot,
  getServerDateSnapshot,
  subscribeToDateSnapshot,
} from "@/lib/argentina-date";

const PHONE_NUMBER = "5492657326131";
const DURATION_MINUTES = 60;
const SERVICES = [
  "Kinesiología deportiva",
  "Kinesiología traumatológica",
  "Terapias manuales",
  "Plan de rehabilitación",
  "Plan de readaptación",
  "Plan de entrenamiento",
];
const DAY_NAMES = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MONTH_NAMES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];
const OPEN_BLOCKS: Record<number, [number, number][]> = {
  1: [
    [450, 660],
    [840, 1200],
  ],
  2: [
    [450, 660],
    [840, 1200],
  ],
  3: [[840, 1200]],
  4: [
    [450, 660],
    [840, 1200],
  ],
  5: [[720, 1080]],
};

type Selection = {
  service: number | null;
  day: number | null;
  time: string | null;
};

function getAvailableDays(today: string) {
  const days: Date[] = [];
  const [year, month, day] = today.split("-").map(Number);
  const currentDate = new Date(Date.UTC(year, month - 1, day));

  while (days.length < 8) {
    currentDate.setUTCDate(currentDate.getUTCDate() + 1);
    if (OPEN_BLOCKS[currentDate.getUTCDay()]) days.push(new Date(currentDate));
  }

  return days;
}

function formatTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(
    minutes % 60,
  ).padStart(2, "0")}`;
}

function getTimesForDay(date: Date) {
  const blocks = OPEN_BLOCKS[date.getUTCDay()] || [];
  const times: string[] = [];

  blocks.forEach(([start, end]) => {
    for (
      let minutes = start;
      minutes + DURATION_MINUTES <= end;
      minutes += DURATION_MINUTES
    ) {
      times.push(formatTime(minutes));
    }
  });

  return times;
}

function formatDate(date: Date) {
  return `${DAY_NAMES[date.getUTCDay()]} ${date.getUTCDate()} de ${
    MONTH_NAMES[date.getUTCMonth()]
  }`;
}

function OptionButton({
  children,
  pressed,
  onClick,
  className = "",
}: {
  children: ReactNode;
  pressed: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`o ${className}`}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export default function Appointment() {
  const currentDate = useSyncExternalStore(
    subscribeToDateSnapshot,
    getArgentinaDateSnapshot,
    getServerDateSnapshot,
  );
  const days = currentDate ? getAvailableDays(currentDate) : [];
  const [selection, setSelection] = useState<Selection>({
    service: null,
    day: null,
    time: null,
  });
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [coverage, setCoverage] = useState("Particular");
  const [confirmation, setConfirmation] = useState("");

  function sendAppointmentRequest() {
    if (
      selection.service === null ||
      selection.day === null ||
      selection.time === null
    ) {
      return;
    }

    const date = days[selection.day];
    const message = `Hola, quiero pedir un turno en MF Kinesiología Activa.\nServicio: ${
      SERVICES[selection.service]
    }\nDía: ${formatDate(date)}\nHorario: ${selection.time}\nPaciente: ${name.trim()}\nTeléfono: ${phone.trim()}\nCobertura: ${coverage}`;

    window.open(
      `https://wa.me/${PHONE_NUMBER}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener",
    );
    setConfirmation(
      `Pedido de turno: ${formatDate(date)}, ${selection.time}. El equipo te confirma por WhatsApp.`,
    );
  }

  return (
    <section id="turnos" className="book">
      <div className="w">
        <h2>Sacá tu turno</h2>
        <p className="sub">
          Elegí servicio, día y horario. Te enviamos el pedido por WhatsApp y el
          equipo lo confirma.
        </p>
        <div className="card">
          <div>
            <div className="step">
              <b>1. Servicio</b>
              <div className="opts" id="svc">
                {SERVICES.map((service, index) => (
                  <OptionButton
                    key={service}
                    pressed={selection.service === index}
                    onClick={() =>
                      setSelection((current) => ({
                        ...current,
                        service: index,
                      }))
                    }
                  >
                    {service}
                  </OptionButton>
                ))}
              </div>
            </div>
            <div className="step">
              <b>2. Día</b>
              <div className="opts" id="days">
                {days.map((date, index) => (
                  <OptionButton
                    key={date.toISOString()}
                    className="day"
                    pressed={selection.day === index}
                    onClick={() =>
                      setSelection((current) => ({
                        ...current,
                        day: index,
                        time: null,
                      }))
                    }
                  >
                    {DAY_NAMES[date.getUTCDay()]}
                    <small>
                      {date.getUTCDate()} {MONTH_NAMES[date.getUTCMonth()]}
                    </small>
                  </OptionButton>
                ))}
              </div>
            </div>
            <div className="step">
              <b>3. Horario</b>
              <div className="opts" id="slots">
                {selection.day === null ? (
                  <span className="note">Elegí primero un día.</span>
                ) : (
                  getTimesForDay(days[selection.day]).map((time) => (
                    <OptionButton
                      key={time}
                      pressed={selection.time === time}
                      onClick={() =>
                        setSelection((current) => ({ ...current, time }))
                      }
                    >
                      {time}
                    </OptionButton>
                  ))
                )}
              </div>
            </div>
            <div className="step">
              <b>4. Tus datos</b>
              <div className="f">
                <label>
                  Nombre y apellido
                  <input
                    autoComplete="name"
                    placeholder="Ej.: Ana Pérez"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </label>
                <label>
                  Teléfono
                  <input
                    type="tel"
                    autoComplete="tel"
                    placeholder="Ej.: 2657 000000"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                  />
                </label>
                <label>
                  Cobertura
                  <select
                    value={coverage}
                    onChange={(event) => setCoverage(event.target.value)}
                  >
                    <option>Particular</option>
                    <option>Obra social (indicar en el chat)</option>
                  </select>
                </label>
              </div>
            </div>
          </div>
          <div className="sum" aria-live="polite">
            <h3>Resumen del turno</h3>
            <dl>
              <dt>Servicio</dt>
              <dd>
                {selection.service === null ? "—" : SERVICES[selection.service]}
              </dd>
              <dt>Día</dt>
              <dd>
                {selection.day === null ? "—" : formatDate(days[selection.day])}
              </dd>
              <dt>Horario</dt>
              <dd>{selection.time || "—"}</dd>
              <dt>Paciente</dt>
              <dd>{name.trim() || "—"}</dd>
            </dl>
            <button
              className="btn"
              type="button"
              disabled={
                selection.service === null ||
                selection.day === null ||
                !selection.time ||
                !name.trim() ||
                phone.trim().length < 6
              }
              onClick={sendAppointmentRequest}
            >
              Pedir turno por WhatsApp
            </button>
            {confirmation && (
              <div className="ok on" id="ok">
                {confirmation}
              </div>
            )}
            <p className="note">
              El equipo confirma la disponibilidad del turno por WhatsApp.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

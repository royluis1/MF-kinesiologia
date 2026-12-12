import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import KinesiologyBooking from "./KinesiologyBooking";
import PilatesBooking from "./PilatesBooking";
import type { AvailabilitySlot } from "@/lib/reservations/domain";

vi.mock("@/app/reservar/actions", () => ({
  createReservationAction: vi.fn(),
}));

const weekStart = "2026-12-14";

function slot(
  area: AvailabilitySlot["area"],
  estado: AvailabilitySlot["estado"],
  motivo: string,
): AvailabilitySlot {
  return {
    area,
    fecha: weekStart,
    inicio: "2026-12-14T12:00:00.000Z",
    fin: "2026-12-14T13:00:00.000Z",
    categoriaId: "category-1",
    categoria: area === "PILATES" ? "Pilates" : "Kinesiología",
    bloques: 2,
    nivel: area === "PILATES" ? "PRINCIPIANTE" : null,
    estado,
    motivo,
  };
}

describe("patient booking screens", () => {
  it("shows unavailable Kinesiología reasons and disables unavailable times", () => {
    const markup = renderToStaticMarkup(
      createElement(KinesiologyBooking, {
        weekStart,
        slots: [slot("KINESIOLOGIA", "SIN_CAMILLA", "No hay camillas disponibles.")],
      }),
    );

    expect(markup).toContain("No hay camillas disponibles.");
    expect(markup).toContain("disabled");
    expect(markup).toContain("<strong class=");
    expect(markup).toContain("Elegí el día");
    expect(markup).toContain("Elegí el horario");
  });

  it("shows unavailable Pilates reasons and disables the time", () => {
    const markup = renderToStaticMarkup(
      createElement(PilatesBooking, {
        weekStart,
        slots: [slot("PILATES", "COMPLETO", "Cupo completo.")],
      }),
    );

    expect(markup).toContain("Cupo completo.");
    expect(markup).toContain("disabled");
    expect(markup).toContain("Turnos de tu nivel");
  });
});

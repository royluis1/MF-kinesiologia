import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import AdminShell from "./AdminShell";

vi.mock("@/app/auth-actions", () => ({
  signOutAction: vi.fn(),
}));

describe("AdminShell", () => {
  it("only renders sections allowed for the secretary", () => {
    const markup = renderToStaticMarkup(
      <AdminShell nombre="Secretaría" rol="SECRETARIA">
        <p>Contenido</p>
      </AdminShell>,
    );

    expect(markup).toContain("Pacientes");
    expect(markup).toContain("Calendarios");
    expect(markup).not.toContain("Feriados");
    expect(markup).not.toContain("Registro de cambios");
    expect(markup).toContain('aria-label="Menú de administración"');
  });

  it("renders the owner-only administration sections for the owner", () => {
    const markup = renderToStaticMarkup(
      <AdminShell nombre="Dueño" rol="DUENO">
        <p>Contenido</p>
      </AdminShell>,
    );

    expect(markup).toContain("Feriados");
    expect(markup).toContain("Cupos");
    expect(markup).toContain("Registro de cambios");
    expect(markup).toContain("Usuarios del personal");
  });
});

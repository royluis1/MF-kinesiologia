import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  findUser: vi.fn(),
  redirect: vi.fn((destination: string): never => {
    throw new Error(`REDIRECT:${destination}`);
  }),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/prisma", () => ({
  getPrismaClient: () => ({ user: { findUnique: mocks.findUser } }),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import { requirePatient } from "./patient-auth";

describe("requirePatient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads only the account identified by the authenticated session", async () => {
    mocks.auth.mockResolvedValue({
      user: { id: "session-patient", email: "patient@example.test" },
    });
    mocks.findUser.mockResolvedValue({
      id: "session-patient",
      email: "patient@example.test",
      nombre: "Paciente",
      celular: "123456789",
      rol: "PACIENTE",
      activo: true,
      perfilPaciente: { nivelPilates: null },
    });

    await expect(requirePatient("/perfil")).resolves.toMatchObject({
      id: "session-patient",
      nombre: "Paciente",
    });
    expect(mocks.findUser).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "session-patient" },
      }),
    );
  });

  it("rejects inactive users and staff accounts from patient pages", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "session-user" } });
    mocks.findUser.mockResolvedValue({
      id: "session-user",
      rol: "SECRETARIA",
      activo: true,
      nombre: "Secretaría",
      celular: "123456789",
      perfilPaciente: null,
    });

    await expect(requirePatient("/perfil")).rejects.toThrow(
      "REDIRECT:/sin-acceso",
    );
  });

  it("redirects unauthenticated visitors to sign-in", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(requirePatient("/perfil")).rejects.toThrow(
      "REDIRECT:/ingresar?callbackUrl=%2Fperfil",
    );
    expect(mocks.findUser).not.toHaveBeenCalled();
  });
});

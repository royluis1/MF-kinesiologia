import { describe, expect, it } from "vitest";
import {
  AdminAuthorizationError,
  assertAdminAction,
  canAccessAdminSection,
  OWNER_ONLY_ACTIONS,
} from "./admin-permissions";

describe("owner-only admin actions", () => {
  it.each(OWNER_ONLY_ACTIONS)(
    "denies PACIENTE from %s",
    (action) => {
      expect(() => assertAdminAction("PACIENTE", action)).toThrow(
        AdminAuthorizationError,
      );
    },
  );

  it.each(OWNER_ONLY_ACTIONS)(
    "denies SECRETARIA from %s",
    (action) => {
      expect(() => assertAdminAction("SECRETARIA", action)).toThrow(
        AdminAuthorizationError,
      );
    },
  );

  it.each(OWNER_ONLY_ACTIONS)("allows DUENO to %s", (action) => {
    expect(() => assertAdminAction("DUENO", action)).not.toThrow();
  });

  describe("payment notification permissions", () => {
    it.each(["SECRETARIA", "DUENO"] as const)(
      "allows %s to access payment notices",
      (role) => {
        expect(canAccessAdminSection(role, "avisos-pago")).toBe(true);
        expect(() =>
          assertAdminAction(role, "payment-notifications.manage"),
        ).not.toThrow();
      },
    );

    it("denies PACIENTE from the payment notice section and action", () => {
      expect(canAccessAdminSection("PACIENTE", "avisos-pago")).toBe(false);
      expect(() =>
        assertAdminAction("PACIENTE", "payment-notifications.manage"),
      ).toThrow(AdminAuthorizationError);
    });
  });
});

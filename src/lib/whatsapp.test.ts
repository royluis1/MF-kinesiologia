import { afterEach, describe, expect, it, vi } from "vitest";
import { whatsappHref } from "./whatsapp";

describe("whatsappHref", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses the configured public number and encodes the message", () => {
    vi.stubEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "54 9 2657-326131");

    expect(whatsappHref("Hola, quiero sacar un turno.")).toBe(
      "https://wa.me/5492657326131?text=Hola%2C%20quiero%20sacar%20un%20turno.",
    );
  });
});

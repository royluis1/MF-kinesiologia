import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryRaw: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({
  getPrismaClient: () => ({ $transaction: mocks.transaction }),
}));

import { consumeSensitiveActionRateLimit } from "./rate-limit";

describe("consumeSensitiveActionRateLimit", () => {
  const now = new Date("2026-01-01T00:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.transaction.mockImplementation(async (callback) =>
      callback({ $queryRaw: mocks.queryRaw }),
    );
  });

  it("allows attempts through the configured maximum", async () => {
    mocks.queryRaw.mockResolvedValue([
      { attempts: 5, windowStartedAt: now },
    ]);

    await expect(
      consumeSensitiveActionRateLimit("patient:cancel", "user-1", 5, 60_000, now),
    ).resolves.toEqual({ allowed: true, retryAfterSeconds: 60 });
  });

  it("rejects attempts beyond the maximum and stores only a hashed key", async () => {
    mocks.queryRaw.mockResolvedValue([
      { attempts: 6, windowStartedAt: now },
    ]);

    await expect(
      consumeSensitiveActionRateLimit("patient:cancel", "user-1", 5, 60_000, now),
    ).resolves.toEqual({ allowed: false, retryAfterSeconds: 60 });

    const [sql, key] = mocks.queryRaw.mock.calls[0] as [
      TemplateStringsArray,
      string,
    ];
    expect(sql.join("")).toContain('ON CONFLICT ("key") DO UPDATE');
    expect(key).toMatch(/^[a-f0-9]{64}$/);
    expect(key).not.toContain("user-1");
  });
});

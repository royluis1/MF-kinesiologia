import "server-only";

import { createHash } from "node:crypto";
import { getPrismaClient } from "@/lib/prisma";

type RateLimitRow = {
  attempts: number;
  windowStartedAt: Date;
};

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

export class RateLimitExceededError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super("Demasiados intentos. Esperá un momento y volvé a intentar.");
    this.name = "RateLimitExceededError";
  }
}

export async function consumeSensitiveActionRateLimit(
  scope: string,
  subject: string,
  maximumAttempts: number,
  windowMilliseconds: number,
  now = new Date(),
): Promise<RateLimitResult> {
  const key = createHash("sha256")
    .update(`${scope}:${subject}`)
    .digest("hex");
  const cutoff = new Date(now.getTime() - windowMilliseconds);
  const rows = await getPrismaClient().$transaction((tx) =>
    tx.$queryRaw<RateLimitRow[]>`
      INSERT INTO "RateLimitBucket" ("key", "attempts", "windowStartedAt", "updatedAt")
      VALUES (${key}, 1, ${now}, ${now})
      ON CONFLICT ("key") DO UPDATE SET
        "attempts" = CASE
          WHEN "RateLimitBucket"."windowStartedAt" <= ${cutoff} THEN 1
          ELSE "RateLimitBucket"."attempts" + 1
        END,
        "windowStartedAt" = CASE
          WHEN "RateLimitBucket"."windowStartedAt" <= ${cutoff} THEN ${now}
          ELSE "RateLimitBucket"."windowStartedAt"
        END,
        "updatedAt" = ${now}
      RETURNING "attempts", "windowStartedAt"
    `,
  );
  const bucket = rows[0];
  if (!bucket) {
    throw new Error("No se pudo registrar el intento de la acción.");
  }

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil(
      (bucket.windowStartedAt.getTime() +
        windowMilliseconds -
        now.getTime()) /
        1000,
    ),
  );
  return {
    allowed: bucket.attempts <= maximumAttempts,
    retryAfterSeconds,
  };
}

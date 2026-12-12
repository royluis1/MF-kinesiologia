import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

declare global {
  var mfPrisma: PrismaClient | undefined;
}

export function getPrismaClient() {
  if (!globalThis.mfPrisma) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL es necesaria para acceder a la base.");
    }

    globalThis.mfPrisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });
  }

  return globalThis.mfPrisma;
}

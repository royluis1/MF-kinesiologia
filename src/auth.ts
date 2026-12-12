import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";
import type { UserRole } from "@/lib/auth-types";
import { getPrismaClient } from "@/lib/prisma";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ account, profile }) {
      if (
        account?.provider !== "google" ||
        profile?.email_verified !== true ||
        typeof profile.email !== "string"
      ) {
        return false;
      }

      const email = normalizeEmail(profile.email);
      const user = await getPrismaClient().user.findUnique({
        where: { email },
        select: { activo: true },
      });

      return user?.activo !== false;
    },
    async jwt({ token, account }) {
      if (account?.provider !== "google" || typeof token.email !== "string") {
        return token;
      }

      const email = normalizeEmail(token.email);
      const prisma = getPrismaClient();
      const staff = await prisma.personalAutorizado.findUnique({
        where: { email },
        select: { activo: true, rol: true },
      });
      const role: UserRole = staff?.activo ? staff.rol : "PACIENTE";
      const googleName =
        typeof token.name === "string" && token.name.trim()
          ? token.name.trim()
          : null;

      const user = await prisma.user.upsert({
        where: { email },
        update: { rol: role },
        create: {
          email,
          nombre: googleName,
          rol: role,
        },
      });

      if (!user.activo) {
        throw new Error("La cuenta está desactivada.");
      }

      token.sub = user.id;
      token.role = user.rol;
      token.profileComplete = Boolean(
        user.nombre?.trim() && user.celular?.trim(),
      );

      return token;
    },
  },
});

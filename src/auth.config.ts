import Google from "next-auth/providers/google";
import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  providers: [Google],
  session: { strategy: "jwt" },
  pages: { signIn: "/ingresar" },
  callbacks: {
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role =
          token.role === "SECRETARIA" || token.role === "DUENO"
            ? token.role
            : "PACIENTE";
        session.user.profileComplete = token.profileComplete === true;
      }

      return session;
    },
  },
} satisfies NextAuthConfig;

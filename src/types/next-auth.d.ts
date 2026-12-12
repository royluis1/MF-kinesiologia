import type { DefaultSession } from "next-auth";
import type { UserRole } from "@/lib/auth-types";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      profileComplete: boolean;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: UserRole;
    profileComplete?: boolean;
  }
}

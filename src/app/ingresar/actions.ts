"use server";

import { z } from "zod";
import { signIn } from "@/auth";
import { safeInternalRedirect } from "@/lib/internal-redirect";

export async function startGoogleSignIn(formData: FormData) {
  const parsed = z.string().max(2048).safeParse(formData.get("callbackUrl"));
  const callbackUrl = safeInternalRedirect(parsed.success ? parsed.data : null);
  const redirectTo = `/perfil/completar?callbackUrl=${encodeURIComponent(callbackUrl)}`;
  await signIn("google", { redirectTo });
}

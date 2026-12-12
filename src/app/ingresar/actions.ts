"use server";

import { signIn } from "@/auth";
import { safeInternalRedirect } from "@/lib/internal-redirect";

export async function startGoogleSignIn(formData: FormData) {
  const callbackUrl = safeInternalRedirect(formData.get("callbackUrl"));
  const redirectTo = `/perfil/completar?callbackUrl=${encodeURIComponent(callbackUrl)}`;
  await signIn("google", { redirectTo });
}

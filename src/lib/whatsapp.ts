const DEFAULT_WHATSAPP_NUMBER = "5492657326131";

export function whatsappHref(message?: string) {
  const configuredNumber =
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.replace(/\D/g, "");
  const number = configuredNumber || DEFAULT_WHATSAPP_NUMBER;
  const query = message ? `?text=${encodeURIComponent(message)}` : "";

  return `https://wa.me/${number}${query}`;
}

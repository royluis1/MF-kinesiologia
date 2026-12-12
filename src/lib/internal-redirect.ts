const INTERNAL_ORIGIN = "https://mf-kinesiologia.local";

export function safeInternalRedirect(value: unknown, fallback = "/") {
  if (typeof value !== "string") {
    return fallback;
  }

  try {
    const url = new URL(value, INTERNAL_ORIGIN);
    if (url.origin !== INTERNAL_ORIGIN) {
      return fallback;
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

export function getArgentinaDateSnapshot() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const dateParts: Record<string, string> = {};

  parts.forEach(({ type, value }) => {
    dateParts[type] = value;
  });

  return `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
}

export function getServerDateSnapshot() {
  return "";
}

export function subscribeToDateSnapshot() {
  return () => {};
}

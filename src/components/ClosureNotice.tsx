"use client";

import { useSyncExternalStore } from "react";
import {
  getArgentinaDateSnapshot,
  getServerDateSnapshot,
  subscribeToDateSnapshot,
} from "@/lib/argentina-date";
import { closureNotices } from "@/data/closures";

function formatClosureDate(date: string) {
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

export default function ClosureNotice() {
  const today = useSyncExternalStore(
    subscribeToDateSnapshot,
    getArgentinaDateSnapshot,
    getServerDateSnapshot,
  );
  const nextClosure = closureNotices
    .filter((notice) => today && notice.date >= today)
    .sort((first, second) => first.date.localeCompare(second.date))[0];

  if (!nextClosure) return null;

  return (
    <aside className="closure-notice" role="status" aria-live="polite">
      <div className="closure-notice__content">
        {nextClosure.isExample && (
          <strong className="closure-notice__badge">Ejemplo</strong>
        )}
        <p>
          El centro no tendrá actividad el{" "}
          <strong>{formatClosureDate(nextClosure.date)}</strong>.{" "}
          {nextClosure.reason}.
        </p>
      </div>
    </aside>
  );
}

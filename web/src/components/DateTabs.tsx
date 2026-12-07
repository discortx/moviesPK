"use client";

import { addDays, formatPktDay, pktDate } from "../lib/time";

/** Date switcher: Today, Tomorrow, then weekday dates, up to the API's 7 days ahead
 * (plan §9.1). `onChange(null)` means today (no `date` in the URL). */
export const DAYS_AHEAD = 7;

/** The `date` URL value if it is today…today+7 (PKT), else today. */
export function validDate(raw: string | null, today = pktDate()): string {
  return raw !== null && raw >= today && raw <= addDays(today, DAYS_AHEAD) ? raw : today;
}

export function DateTabs({
  value,
  onChange,
}: {
  value: string;
  onChange: (date: string | null) => void;
}) {
  const today = pktDate();
  return (
    <nav aria-label="Date" className="flex gap-2 overflow-x-auto pb-1">
      {Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => addDays(today, i)).map((d, i) => (
        <button
          key={d}
          type="button"
          aria-pressed={d === value}
          onClick={() => onChange(d === today ? null : d)}
          className={`shrink-0 rounded-md border px-3 py-2 text-sm ${
            d === value
              ? "border-foreground bg-foreground font-semibold text-background"
              : "border-control hover:bg-surface"
          }`}
        >
          {i === 0 ? "Today" : i === 1 ? "Tomorrow" : formatPktDay(d)}
        </button>
      ))}
    </nav>
  );
}

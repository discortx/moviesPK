"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { addDays, formatPktDay, formatPktShortDay, pktDate } from "../lib/time";

/**
 * Day tabs (design.md §0.6, M7): Today, Tomorrow, then "Sat 12", each with the day's name
 * over its date. Today and Tomorrow keep those words as their names (the date beside them is
 * shown, not read). On a phone the row scrolls and snaps.
 *
 * The range is the API's: today to today + 14 (`DAYS_AHEAD`). The row covers the first week
 * (to today + 7, `STRIP_DAYS`); a last "Choose date" opens every date in the range, so the
 * second week is one tap away without a 15-pill row. With `days` (the dates that have shows,
 * from `/api/v1/days`), Today and Tomorrow always show, later days of the week only when they
 * have shows, and the list marks the dates without shows "no shows listed yet". Without
 * `days` (it could not be loaded) the row shows the whole week and the list marks nothing.
 * A chosen day that is otherwise left out is shown in the row. `onChange(null)` means today
 * (no `date` in the URL).
 */
export const DAYS_AHEAD = 14;
/** The row's last day: today + 7. Later dates are reached through "Choose date". */
export const STRIP_DAYS = 7;

/** The `date` URL value if it is today…today+14 (PKT), else today. */
export function validDate(raw: string | null, today = pktDate()): string {
  return raw !== null && raw >= today && raw <= addDays(today, DAYS_AHEAD) ? raw : today;
}

/** "today", "tomorrow" or "on Sat 12", for sentences about the chosen day. */
export function dayPhrase(date: string, today: string): string {
  if (date === today) return "today";
  if (date === addDays(today, 1)) return "tomorrow";
  return `on ${formatPktShortDay(date)}`;
}

export const MIDNIGHT_NOTE = "Shows after midnight are listed under the next day.";

function DayName({ date, index }: { date: string; index: number }) {
  const [name, num] = formatPktShortDay(date).split(" ");
  return index < 2 ? (
    <>
      <span>{index === 0 ? "Today" : "Tomorrow"}</span>
      <span aria-hidden="true" className="day-tab-date">
        {num}
      </span>
    </>
  ) : (
    <>
      <span>{name}</span> <span className="day-tab-date">{num}</span>
    </>
  );
}

export function DateTabs({
  value,
  onChange,
  today = pktDate(),
  days,
  midnightNote = false,
  status,
}: {
  value: string;
  onChange: ((date: string | null) => void) | null;
  /** The PKT date the pills start from. */
  today?: string;
  /** The dates with shows (`/api/v1/days`); undefined or null shows every day. */
  days?: readonly string[] | null;
  /** The permanent line under the pills (movie and cinema pages until §0.6 reaches them). */
  midnightNote?: boolean;
  /** A line shown with the note. */
  status?: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const chooser = useRef<HTMLButtonElement>(null);
  const all = Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => addDays(today, i));
  const has = days ? new Set(days) : null;
  const shown = all.filter(
    (d, i) => d === value || (i <= STRIP_DAYS && (has === null || i < 2 || has.has(d))),
  );
  const pick = (d: string) => onChange?.(d === today ? null : d);

  return (
    <div className="flex flex-col gap-2">
      <div
        className={`flex flex-col gap-2 ${midnightNote ? "lg:flex-row lg:items-center lg:justify-between lg:gap-6" : ""}`}
      >
        <nav
          aria-label="Date"
          className="-mx-(--page-x) -my-1 scroll-px-(--page-x) overflow-x-auto px-(--page-x) pt-1 pb-2 [scrollbar-width:none]"
        >
          <ul className="flex snap-x gap-2">
            {shown.map((d) => {
              const i = all.indexOf(d);
              return (
                <li key={d} className="shrink-0 snap-start">
                  <button
                    type="button"
                    aria-pressed={d === value}
                    title={i > 1 ? formatPktDay(d) : undefined}
                    onClick={onChange ? () => pick(d) : undefined}
                    className="day-tab"
                  >
                    <DayName date={d} index={i} />
                  </button>
                </li>
              );
            })}
            <li className="shrink-0 snap-start">
              <button
                ref={chooser}
                type="button"
                aria-expanded={open}
                aria-controls={`${id}-days`}
                onClick={() => setOpen((o) => !o)}
                className="day-tab day-tab-more"
              >
                Choose date
              </button>
            </li>
          </ul>
        </nav>
        {midnightNote || status ? (
          <div className="flex flex-col gap-1 text-sm text-muted lg:shrink-0 lg:items-end lg:text-right">
            {status}
            {midnightNote ? <p>{MIDNIGHT_NOTE}</p> : null}
          </div>
        ) : null}
      </div>
      <ul
        id={`${id}-days`}
        aria-label="Every date"
        className="day-list"
        hidden={!open}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.preventDefault();
          setOpen(false);
          chooser.current?.focus();
        }}
      >
        {all.map((d, i) => (
          <li key={d}>
            <button
              type="button"
              aria-pressed={d === value}
              onClick={() => {
                pick(d);
                setOpen(false);
                chooser.current?.focus();
              }}
              className="day-list-item"
            >
              <span className="font-semibold">
                {i === 0 ? "Today" : i === 1 ? "Tomorrow" : formatPktDay(d)}
              </span>
              {has === null || has.has(d) ? null : (
                <span className="text-muted">no shows listed yet</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

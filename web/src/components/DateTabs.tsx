"use client";

import type { ReactNode } from "react";
import { addDays, formatPktDay, formatPktShortDay, pktDate } from "../lib/time";

/**
 * Day tabs (ui.md §3.3; figma-redesign-plan.md, PR 4): Today, Tomorrow, then "Sat 12", up to
 * the API's 7 days ahead (plan §9.1), each with the day's name over its date. Today and
 * Tomorrow keep those words as their names (the date beside them is shown, not read). Every pill is enabled: a list page cannot know which days have shows, so an
 * empty day gets the empty state. On a phone the row scrolls and snaps.
 * `onChange(null)` means today (no `date` in the URL).
 */
export const DAYS_AHEAD = 7;

/** The `date` URL value if it is today…today+7 (PKT), else today. */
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

export function DateTabs({
  value,
  onChange,
  today = pktDate(),
  midnightNote = false,
  status,
}: {
  value: string;
  onChange: ((date: string | null) => void) | null;
  /** The PKT date the pills start from. */
  today?: string;
  /** The permanent line under the pills (city page); beside them from 1024px. */
  midnightNote?: boolean;
  /** A line shown with the note (the city page's movie count). */
  status?: ReactNode;
}) {
  return (
    <div
      className={`flex flex-col gap-2 ${midnightNote ? "lg:flex-row lg:items-center lg:justify-between lg:gap-6" : ""}`}
    >
      <nav
        aria-label="Date"
        className="-mx-(--page-x) scroll-px-(--page-x) overflow-x-auto px-(--page-x) pb-1 [scrollbar-width:none]"
      >
        <ul className="flex snap-x gap-2">
          {Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => addDays(today, i)).map((d, i) => (
            <li key={d} className="shrink-0 snap-start">
              <button
                type="button"
                aria-pressed={d === value}
                title={i > 1 ? formatPktDay(d) : undefined}
                onClick={onChange ? () => onChange(d === today ? null : d) : undefined}
                className="day-tab"
              >
                {i < 2 ? (
                  <>
                    <span>{i === 0 ? "Today" : "Tomorrow"}</span>
                    <span aria-hidden="true" className="day-tab-date">
                      {formatPktShortDay(d).split(" ")[1]}
                    </span>
                  </>
                ) : (
                  <>
                    <span>{formatPktShortDay(d).split(" ")[0]}</span>{" "}
                    <span className="day-tab-date">{formatPktShortDay(d).split(" ")[1]}</span>
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {midnightNote || status ? (
        <div className="flex flex-col gap-1 text-sm text-muted lg:shrink-0 lg:items-end lg:text-right">
          {status}
          {midnightNote ? <p>{MIDNIGHT_NOTE}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

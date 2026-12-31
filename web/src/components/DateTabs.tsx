"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import type { Messages } from "../messages/en";
import { fill } from "../messages/format";
import { useId, type ReactNode } from "react";
import { addDays, formatPktDay, formatPktShortDay, pktDate } from "../lib/time";
import { useSheetDialog } from "./useSheetDialog";

/**
 * Day tabs (design.md §0.6, M7): Today, Tomorrow, then "Sat 12", each with the day's name
 * over its date. Today and Tomorrow keep those words as their names (the date beside them is
 * shown, not read). On a phone the row scrolls and snaps.
 *
 * The range is the API's: today to today + 14 (`DAYS_AHEAD`). The row is minimal (owner,
 * 2026-12-17): only Today and Tomorrow, then a calendar button ("More dates"), which opens a
 * dialog with every date in the range, Today and Tomorrow included. Picking a date
 * closes it. A later date chosen from that list is shown in the row
 * too, pressed, so the page always says which day it shows. With `days` (the dates that have
 * shows, from `/api/v1/days`) the list marks the dates without shows "no shows listed yet";
 * without it (it could not be loaded) the list marks nothing. `onChange(null)` means today
 * (no `date` in the URL).
 */
export const DAYS_AHEAD = 14;
/** The row's days: Today and Tomorrow. Later dates are in the calendar ("More dates"). */
export const STRIP_DAYS = 2;

/** The `date` URL value if it is today…today+14 (PKT), else today. */
export function validDate(raw: string | null, today = pktDate()): string {
  return raw !== null && raw >= today && raw <= addDays(today, DAYS_AHEAD) ? raw : today;
}

/**
 * The day a page's links carry in `?date=`: the one on show, unless it is today and nobody
 * picked it. A page that moved to tomorrow by itself carries tomorrow.
 */
export function linkDay(shown: string, today: string, picked: string | null): string | null {
  return shown !== today || picked === today ? shown : null;
}

/** "today", "tomorrow" or "on Sat 12", for sentences about the chosen day. */
export function dayPhrase(date: string, today: string, msg: Messages): string {
  if (date === today) return msg.when.today;
  if (date === addDays(today, 1)) return msg.when.tomorrow;
  return fill(msg.when.on, { day: formatPktShortDay(date, msg) });
}

function DayName({ date, index }: { date: string; index: number }) {
  const msg = useMessages();
  const [name, num] = formatPktShortDay(date, msg).split(" ");
  return index < 2 ? (
    <>
      <span>{index === 0 ? msg.dates.today : msg.dates.tomorrow}</span>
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
  const msg = useMessages();
  const { open: openPicker, close: closePicker, dialogProps } = useSheetDialog();
  const all = Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => addDays(today, i));
  const has = days ? new Set(days) : null;
  const shown = all.filter((d, i) => i < STRIP_DAYS || d === value);
  const pick = (d: string) => onChange?.(d === today ? null : d);

  return (
    <div className="date-selector flex flex-col gap-2">
      <div
        className={`flex flex-col gap-2 ${midnightNote ? "lg:flex-row lg:items-center lg:justify-between lg:gap-6" : ""}`}
      >
        <nav
          aria-label={msg.dates.nav}
          className="glide -mx-(--page-x) -my-1 scroll-px-(--page-x) overflow-x-auto px-(--page-x) pt-1 pb-2 [scrollbar-width:none]"
        >
          <ul className="flex snap-x gap-2">
            {shown.map((d) => {
              const i = all.indexOf(d);
              return (
                <li key={d} className="shrink-0 snap-start">
                  <button
                    type="button"
                    aria-pressed={d === value}
                    title={i > 1 ? formatPktDay(d, msg) : undefined}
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
                type="button"
                aria-label={msg.dates.more}
                aria-haspopup="dialog"
                title={msg.dates.more}
                onClick={(e) => openPicker(e.currentTarget)}
                className="day-tab day-tab-more"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="5" width="18" height="16" rx="2" />
                  <path d="M3 10h18M8 3v4M16 3v4" />
                </svg>
              </button>
            </li>
          </ul>
        </nav>
        {midnightNote || status ? (
          <div className="flex flex-col gap-1 text-sm text-muted lg:shrink-0 lg:items-end lg:text-end">
            {status}
            {midnightNote ? <p>{msg.dates.midnight}</p> : null}
          </div>
        ) : null}
      </div>
      <dialog {...dialogProps} data-calendar="" aria-labelledby={`${id}-title`}>
        <div className="sheet-panel">
          <div className="sheet-content">
            <div className="sheet-head">
              <h2 id={`${id}-title`}>{msg.dates.choose}</h2>
            </div>
            <div className="sheet-body">
              <ul aria-label={msg.dates.every} className="day-list">
                {all.map((d, i) => (
                  <li key={d}>
                    <button
                      type="button"
                      aria-pressed={d === value}
                      onClick={() => {
                        pick(d);
                        closePicker();
                      }}
                      className="day-list-item"
                    >
                      <span className="font-semibold">
                        {i === 0
                          ? msg.dates.today
                          : i === 1
                            ? msg.dates.tomorrow
                            : formatPktDay(d, msg)}
                      </span>
                      {has === null || has.has(d) ? null : (
                        <span className="text-muted">{msg.dates.none}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="sheet-foot">
              <span />
              <button type="button" className="btn btn-primary" onClick={closePicker}>
                {msg.close}
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}

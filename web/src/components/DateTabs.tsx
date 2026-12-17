"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { addDays, formatPktDay, formatPktShortDay, pktDate } from "../lib/time";
import { useMorphDialog } from "./useMorphDialog";

/**
 * Day tabs (design.md §0.6, M7): Today, Tomorrow, then "Sat 12", each with the day's name
 * over its date. Today and Tomorrow keep those words as their names (the date beside them is
 * shown, not read). On a phone the row scrolls and snaps.
 *
 * The range is the API's: today to today + 14 (`DAYS_AHEAD`). The row is minimal (owner,
 * 2026-12-17): only Today and Tomorrow, then a calendar button ("More dates"), which opens a
 * dialog with every date in the range, Today and Tomorrow included. The dialog grows out of
 * the button and shrinks back into it, like the filter sheet (useMorphDialog); picking a date
 * closes it. A later date chosen from that list is shown in the row
 * too, pressed, so the page always says which day it shows. With `days` (the dates that have
 * shows, from `/api/v1/days`) the list marks the dates without shows "no shows listed yet";
 * without it (it could not be loaded) the list marks nothing. `onChange(null)` means today
 * (no `date` in the URL).
 *
 * The chosen day's fill slides from pill to pill (owner, 2026-12-17), like the nav's tabs.
 * The pills differ in width, so one fill behind them (`.day-slide`) is measured and moved
 * by `useDaySlide`. Until that first measurement (server HTML, no JS) the pressed pill
 * draws its own fill, so nothing jumps on load and nothing waits for hydration.
 */
export const DAYS_AHEAD = 14;
/** The row's days: Today and Tomorrow. Later dates are in the calendar ("More dates"). */
export const STRIP_DAYS = 2;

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

/**
 * Puts the fill under the pressed pill. The first placement has no transition (the strip
 * gets `data-slide` only after it), later ones slide. offsetLeft/offsetWidth ignore the
 * pills' hover and press transforms. Re-measured when the row's size changes (fonts, zoom).
 */
function useDaySlide(value: string, count: number) {
  const row = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const box = row.current;
    const el = fill.current;
    if (!box || !el) return;
    const place = () => {
      const tab = box.querySelector<HTMLElement>('.day-tab[aria-pressed="true"]');
      if (!tab) {
        delete box.dataset.slide;
        return;
      }
      el.style.width = `${tab.offsetWidth}px`;
      el.style.height = `${tab.offsetHeight}px`;
      el.style.transform = `translate(${tab.offsetLeft}px, ${tab.offsetTop}px)`;
      if (box.dataset.slide === undefined) {
        void el.offsetWidth; // apply the first place before transitions are on
        box.dataset.slide = "";
      }
    };
    place();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(place);
    watch.observe(box);
    return () => watch.disconnect();
  }, [value, count]);
  return { row, fill };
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
  const { open: openPicker, close: closePicker, dialogProps, panel, content } = useMorphDialog();
  const all = Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => addDays(today, i));
  const has = days ? new Set(days) : null;
  const shown = all.filter((d, i) => i < STRIP_DAYS || d === value);
  const pick = (d: string) => onChange?.(d === today ? null : d);
  const { row, fill } = useDaySlide(value, shown.length);

  return (
    <div className="flex flex-col gap-2">
      <div
        className={`flex flex-col gap-2 ${midnightNote ? "lg:flex-row lg:items-center lg:justify-between lg:gap-6" : ""}`}
      >
        <nav
          aria-label="Date"
          className="-mx-(--page-x) -my-1 scroll-px-(--page-x) overflow-x-auto px-(--page-x) pt-1 pb-2 [scrollbar-width:none]"
        >
          <div ref={row} className="day-strip">
            <span ref={fill} aria-hidden="true" className="day-slide" />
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
                  type="button"
                  aria-label="More dates"
                  aria-haspopup="dialog"
                  title="More dates"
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
          </div>
        </nav>
        {midnightNote || status ? (
          <div className="flex flex-col gap-1 text-sm text-muted lg:shrink-0 lg:items-end lg:text-right">
            {status}
            {midnightNote ? <p>{MIDNIGHT_NOTE}</p> : null}
          </div>
        ) : null}
      </div>
      <dialog {...dialogProps} aria-labelledby={`${id}-title`}>
        <div ref={panel} className="sheet-panel">
          <div ref={content} className="sheet-content">
            <div className="sheet-head">
              <h2 id={`${id}-title`}>Choose a date</h2>
            </div>
            <div className="sheet-body">
              <ul aria-label="Every date" className="day-list">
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
            <div className="sheet-foot">
              <span />
              <button type="button" className="btn btn-primary" onClick={closePicker}>
                Close
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}

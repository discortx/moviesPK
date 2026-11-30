/**
 * Movie-page showtime filters (plan P3-07, §9.3): date, format, language and time window,
 * all in the URL. Date changes refetch (one payload per city and date); the others are
 * applied in the browser. Seat status is never a filter: `unknown` must not be treated as
 * sold out (§10.6), so nothing is hidden because of seats.
 */

import { PKT_ZONE } from "../../lib/time";
import type { Showtime } from "../../lib/types";

export const TIME_WINDOWS = {
  morning: { label: "Morning (before 12 PM)", from: 0, to: 12 },
  afternoon: { label: "Afternoon (12–5 PM)", from: 12, to: 17 },
  evening: { label: "Evening (5–9 PM)", from: 17, to: 21 },
  night: { label: "Night (9 PM and later)", from: 21, to: 24 },
} as const;
export type TimeWindow = keyof typeof TIME_WINDOWS;

const hourFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: PKT_ZONE,
  hour: "2-digit",
  hourCycle: "h23",
});

/** The PKT hour (0–23) of an instant. */
export function pktHour(iso: string): number {
  return Number(hourFmt.format(new Date(iso)));
}

export interface ShowtimeFilters {
  format: string | null;
  lang: string | null;
  time: TimeWindow | null;
}

export function parseShowtimeFilters(params: URLSearchParams): ShowtimeFilters {
  const time = params.get("time");
  return {
    format: params.get("format") || null,
    lang: params.get("lang") || null,
    time: time !== null && time in TIME_WINDOWS ? (time as TimeWindow) : null,
  };
}

export function matchesShowtime(show: Showtime, f: ShowtimeFilters): boolean {
  if (f.format !== null && show.format !== f.format) return false;
  if (f.lang !== null && show.language !== f.lang) return false;
  if (f.time !== null) {
    const h = pktHour(show.startsAt);
    const w = TIME_WINDOWS[f.time];
    if (h < w.from || h >= w.to) return false;
  }
  return true;
}

/** Formats and languages present in a payload, for the filter menus. */
export function showtimeOptions(shows: readonly Showtime[]): { format: string[]; lang: string[] } {
  const format = new Set<string>();
  const lang = new Set<string>();
  for (const s of shows) {
    format.add(s.format);
    lang.add(s.language);
  }
  return { format: [...format].sort(), lang: [...lang].sort() };
}

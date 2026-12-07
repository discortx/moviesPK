/**
 * PKT formatting (plan §9.1 "PKT date grouping", §9.3). Pakistan Standard Time is UTC+5
 * all year (no daylight saving). Showtimes are UTC instants from the API; everything a
 * visitor reads is shown in PKT, whatever the device's own time zone.
 */

export const PKT_ZONE = "Asia/Karachi";
const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;

const timeFmt = new Intl.DateTimeFormat("en-PK", {
  timeZone: PKT_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const dayFmt = new Intl.DateTimeFormat("en-PK", {
  timeZone: PKT_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
});

/** "7:30 PM" for an ISO instant, in PKT. */
export function formatPktTime(iso: string): string {
  return timeFmt
    .format(new Date(iso))
    .replace(/\s?([ap])\.?m\.?$/i, (_m, p: string) => ` ${p.toUpperCase()}M`);
}

/** "Mon, 30 Nov" for a PKT calendar date `YYYY-MM-DD`. */
export function formatPktDay(date: string): string {
  return dayFmt.format(new Date(`${date}T12:00:00+05:00`));
}

const shortDayFmt = new Intl.DateTimeFormat("en-PK", {
  timeZone: PKT_ZONE,
  weekday: "short",
  day: "numeric",
});

/** "Sat 12" for a PKT calendar date `YYYY-MM-DD` (day pills). */
export function formatPktShortDay(date: string): string {
  const parts = shortDayFmt.formatToParts(new Date(`${date}T12:00:00+05:00`));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("weekday")} ${get("day")}`;
}

/** The PKT calendar date `YYYY-MM-DD` of an instant (default: now). */
export function pktDate(at: Date = new Date()): string {
  return new Date(at.getTime() + PKT_OFFSET_MS).toISOString().slice(0, 10);
}

/** `YYYY-MM-DD` plus `days` (calendar arithmetic, no time zone involved). */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** "as of 7:30 PM PKT", for data freshness labels. */
export function asOfLabel(iso: string): string {
  return `as of ${formatPktTime(iso)} PKT`;
}

/** The current time in ms (server components read the clock once per render). */
export function nowMs(): number {
  return Date.now();
}

/**
 * PKT formatting (plan §9.1 "PKT date grouping", §9.3). Pakistan Standard Time is UTC+5
 * all year (no daylight saving). Showtimes are UTC instants from the API; everything a
 * visitor reads is shown in PKT, whatever the device's own time zone.
 */

import type { Messages } from "../messages/en";
import { fill } from "../messages/format";

export const PKT_ZONE = "Asia/Karachi";
const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;

const timeFmt = new Intl.DateTimeFormat("en-PK", {
  timeZone: PKT_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** "7:30 PM" for an ISO instant, in PKT. */
export function formatPktTime(iso: string): string {
  return timeFmt
    .format(new Date(iso))
    .replace(/\s?([ap])\.?m\.?$/i, (_m, p: string) => ` ${p.toUpperCase()}M`);
}

/** The weekday, day and month of a calendar date `YYYY-MM-DD`, as the page's language names them. */
function dayNames(date: string, msg: Messages) {
  const at = new Date(`${date}T00:00:00Z`);
  return {
    weekday: msg.dates.weekdays[at.getUTCDay()] ?? "",
    day: String(at.getUTCDate()),
    month: msg.dates.months[at.getUTCMonth()] ?? "",
  };
}

/** "Mon, 30 Nov" for a PKT calendar date `YYYY-MM-DD`. */
export function formatPktDay(date: string, msg: Messages): string {
  return fill(msg.dates.long, dayNames(date, msg));
}

/** "Sat 12" for a PKT calendar date `YYYY-MM-DD` (day pills). */
export function formatPktShortDay(date: string, msg: Messages): string {
  const { weekday, day } = dayNames(date, msg);
  return `${weekday} ${day}`;
}

/** The PKT calendar date `YYYY-MM-DD` of an instant (default: now). */
export function pktDate(at: Date = new Date()): string {
  return new Date(at.getTime() + PKT_OFFSET_MS).toISOString().slice(0, 10);
}

/** `YYYY-MM-DD` plus `days` (calendar arithmetic, no time zone involved). */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * For a show from 00:00 to 04:59 PKT, the short name of the evening it belongs to ("Fri" for
 * 1:30 AM on Saturday); null for any other time. Such shows are listed under the next
 * calendar day, so the chip names the night (design.md Δ10).
 */
export function lateNightOf(iso: string, msg: Messages): string | null {
  const at = Date.parse(iso);
  const hour = new Date(at + PKT_OFFSET_MS).getUTCHours();
  if (hour >= 5) return null;
  return dayNames(pktDate(new Date(at - 24 * 60 * 60 * 1000)), msg).weekday;
}

/** The later of two ISO instants, either of which may be missing. */
export const later = (a: string | undefined, b: string | undefined): string | undefined =>
  a && b ? (a > b ? a : b) : (a ?? b);

/** "as of 7:30 PM PKT", for data freshness labels. */
export function asOfLabel(iso: string, msg: Messages): string {
  return fill(msg.dates.asOf, { time: formatPktTime(iso) });
}

/** The current time in ms (server components read the clock once per render). */
export function nowMs(): number {
  return Date.now();
}

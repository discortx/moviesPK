import type { Day } from "./types";

// Visitors see Pakistan time, whatever the clock of the server or the visitor says.
const PAKISTAN = "Asia/Karachi";
const FIVE_HOURS = 5 * 60 * 60 * 1000;
const ONE_DAY = 24 * 60 * 60 * 1000;
const SIX_HOURS = 6 * 60 * 60 * 1000;

/** The date in Pakistan, for example "2026-12-26". `daysAhead` 1 means tomorrow. */
export function dateInPakistan(daysAhead = 0, now = Date.now()): string {
  return new Date(now + FIVE_HOURS + daysAhead * ONE_DAY).toISOString().slice(0, 10);
}

/** "7:30 PM" */
export function formatTime(time: string): string {
  return new Date(time).toLocaleTimeString("en-US", {
    timeZone: PAKISTAN,
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "26 Dec, 7:30 PM" */
export function formatDateTime(time: string): string {
  const day = new Date(time).toLocaleDateString("en-GB", {
    timeZone: PAKISTAN,
    day: "numeric",
    month: "short",
  });
  return `${day}, ${formatTime(time)}`;
}

/** "Today", "Tomorrow" or "Mon 28 Dec" */
export function formatDay(date: string, now = Date.now()): string {
  if (date === dateInPakistan(0, now)) return "Today";
  if (date === dateInPakistan(1, now)) return "Tomorrow";
  return new Date(`${date}T00:00:00Z`)
    .toLocaleDateString("en-GB", {
      timeZone: "UTC",
      weekday: "short",
      day: "numeric",
      month: "short",
    })
    .replace(",", "");
}

/** "Today", "Tomorrow" or "Mon": the small text on a date card. */
export function formatWeekday(date: string): string {
  return formatDay(date).split(" ")[0] ?? "";
}

/**
 * The day to show: the one in the address if it has shows, else the first day that has shows.
 * Late at night today has no shows left, so the first day is then tomorrow.
 */
export function chooseDate(days: Day[], wanted: string | undefined): string {
  const found = days.find((day) => day.date === wanted) ?? days[0];
  return found ? found.date : dateInPakistan();
}

/** True when a cinema was last read more than 6 hours ago. */
export function isOld(time: string | undefined, now = Date.now()): boolean {
  return time !== undefined && now - Date.parse(time) > SIX_HOURS;
}

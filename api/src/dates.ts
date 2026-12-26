// Pakistan is always 5 hours ahead of UTC (there is no summer time).
// The database stores UTC, but visitors choose days in Pakistan time (PKT).

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const PKT_OFFSET = 5 * HOUR;

export const MAX_DAYS_AHEAD = 14;

/** Today's date in Pakistan, for example "2026-12-26". */
export function todayInPakistan(now = new Date()): string {
  return new Date(now.getTime() + PKT_OFFSET).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const time = Date.parse(`${date}T00:00:00Z`) + days * DAY;
  return new Date(time).toISOString().slice(0, 10);
}

/** True for a real date like "2026-12-26", false for "2026-02-30" or "hello". */
export function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const time = Date.parse(`${text}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === text;
}

/** The UTC time at which a day starts in Pakistan. */
export function startOfDay(date: string): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) - PKT_OFFSET);
}

/** A MongoDB filter for the shows of one day. Shows that have already started are left out. */
export function showsOnDay(date: string, now = new Date()): { $gte: Date; $lt: Date } {
  const start = startOfDay(date);
  const end = startOfDay(addDays(date, 1));
  return { $gte: now > start ? now : start, $lt: end };
}

export function secondsUntilMidnight(now = new Date()): number {
  const midnight = startOfDay(addDays(todayInPakistan(now), 1));
  return Math.max(1, Math.floor((midnight.getTime() - now.getTime()) / 1000));
}

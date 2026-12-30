import type { HealthStatus, Showtime } from "./types";
import { STALE_AFTER_MS } from "./booking";

export function active(show: Pick<Showtime, "status" | "startsAt">, now: number): boolean {
  return show.status === "active" && Date.parse(show.startsAt) > now;
}

/** Immutable projection, shared by initial HTML, JSON-LD and client-side day changes. */
export function remaining<T extends { showtimes: Showtime[] }>(
  groups: readonly T[],
  now: number,
): T[] {
  return groups.flatMap((group) => {
    const showtimes = group.showtimes.filter((s) => active(s, now));
    return showtimes.length ? [{ ...group, showtimes }] : [];
  });
}

export function scheduleState(
  venue: {
    status: HealthStatus;
    lastScrapedAt?: string;
    runs: readonly { job: string; status: string; listed?: number; finishedAt?: string }[];
  },
  now: number,
) {
  const full = venue.runs.find((run) => run.job === "full");
  if (full?.status === "blocked" || full?.status === "drift") return "review";
  if (full?.status === "failed") return "failed";
  if (full?.status === "ok" && full.listed === 0) {
    const age = now - Date.parse(full.finishedAt ?? "");
    if (age >= 0 && age <= STALE_AFTER_MS) return "empty";
  }
  if (!full && venue.status !== "ok" && venue.status !== "partial") return venue.status;
  const age = now - Date.parse(venue.lastScrapedAt ?? "");
  if (!Number.isFinite(age) || age < 0) return "unknown";
  if (age > STALE_AFTER_MS) return "stale";
  return (full?.status ?? venue.status) === "partial" ? "partial" : "ok";
}

/** Do not infer a classification from a truncated operator value. */
export function certification(value?: string) {
  const code = value?.trim();
  return code && !/^pg[\s-]*1$/i.test(code) ? code : undefined;
}

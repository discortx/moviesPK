import { z } from "zod";
import { CITIES } from "./cities.js";
import { addDays, isIsoDate, pktDate } from "./dates.js";
import { notFoundError } from "./errors.js";

/** Query parameters shared by the endpoints (plan §9.1). All schemas are strict. */

/**
 * How far ahead a `date` may be: today + 14 (widened from 7 on 2026-12-16; the scraper's
 * `SHOWTIME_DAYS` and the web's `DAYS_AHEAD` use the same number).
 */
export const MAX_DAYS_AHEAD = 14;

const citySlugs = CITIES.map((c) => c.slug) as [string, ...string[]];
export const CityParam = z.enum(citySlugs);

/**
 * `date`: `YYYY-MM-DD` PKT, from yesterday to today + 14 (inclusive); defaults to today.
 * Evaluated per request, so "today" is always the current PKT date.
 *
 * Yesterday is accepted for requests that cross midnight: the site puts the PKT date it
 * computed into the URL (so each day has its own cache key), and a request built at 23:59:59
 * can arrive after 00:00. It gets an empty list (see `showtimeWindow`), not a 400.
 */
export function dateParam(now: () => Date = () => new Date()) {
  return z
    .string()
    .refine(isIsoDate, "date must be YYYY-MM-DD")
    .optional()
    .transform((value, ctx) => {
      const today = pktDate(now());
      const date = value ?? today;
      const first = addDays(today, -1);
      if (date < first || date > addDays(today, MAX_DAYS_AHEAD)) {
        ctx.addIssue({
          code: "custom",
          message: `date must be between ${first} and ${addDays(today, MAX_DAYS_AHEAD)} (PKT)`,
        });
        return z.NEVER;
      }
      return date;
    });
}

/** Path ids and slugs: lowercase slug, at most 80 characters. */
export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** A path segment that is a valid slug, otherwise a 404 (never a DB query). */
export function slugOr404(value: unknown, message: string): string {
  const slug = String(value);
  if (slug.length > 80 || !SLUG.test(slug)) throw notFoundError(message);
  return slug;
}

import type { RequestHandler } from "express";
import { z } from "zod";
import { CityParam, MAX_DAYS_AHEAD, SLUG, dateParam } from "./lib/params.js";
import { cacheHeaders, noStore, type CachePolicy } from "./middleware/cacheHeaders.js";
import { etag } from "./middleware/etag.js";
import { validateQuery } from "./middleware/validate.js";
import { BOUNDS, RADIUS_KM } from "./schemas/vocab.js";

/**
 * The one table of route policies (plan P3-02, §9.1, §9.2): for every route its strict
 * query schema (unknown parameters → 400 before any database call), its edge cache policy
 * (emitted as `Vercel-CDN-Cache-Control`), and its payload cap. Routes take all three from
 * here through {@link policy}; `test/policies.test.ts` asserts the headers of every route
 * and that every registered route has an entry.
 */

export interface RoutePolicy {
  /** Strict query schema; the parsed value is `res.locals.query`. */
  schema: z.ZodType;
  /** Edge cache policy, or `no-store` (only `/health`). */
  cache: CachePolicy | "no-store";
  /** Most items a list response may hold. */
  cap?: number;
}

const Empty = z.strictObject({});

/** A coordinate on the 0.05° grid: at most 2 decimals, a multiple of 0.05, in bounds. */
function snapped(min: number, max: number, name: string) {
  return z
    .string()
    .regex(/^-?\d{1,3}(\.\d{1,2})?$/, `${name} must have at most 2 decimal places`)
    .transform(Number)
    .refine((v) => Math.round(v * 100) % 5 === 0, `${name} must be a multiple of 0.05`)
    .refine((v) => v >= min && v <= max, `${name} is outside the service area`);
}

export const CinemasQuery = z.strictObject({ city: CityParam.optional() });

export const NearbyQuery = z.strictObject({
  lat: snapped(BOUNDS.minLat, BOUNDS.maxLat, "lat"),
  lng: snapped(BOUNDS.minLng, BOUNDS.maxLng, "lng"),
  radiusKm: z
    .enum(RADIUS_KM.map(String) as [string, ...string[]])
    .default("25")
    .transform(Number),
  limit: z
    .string()
    .regex(/^\d{1,2}$/, "limit must be 1-50")
    .transform(Number)
    .refine((v) => v >= 1 && v <= 50, "limit must be 1-50")
    .default(20),
});

export const DateQuery = z.strictObject({ date: dateParam() });

/** A day's listings, in one city or (no `city`) in every city: the site's "All cities". */
export const CityDateQuery = z.strictObject({ city: CityParam.optional(), date: dateParam() });

/** A slug or cinema id in a query: the path rule (SLUG), at most 80 characters. */
const SlugParam = z.string().max(80).regex(SLUG, "must be a lowercase slug");

/** The days with shows, in a city (or every city), for one movie or one cinema if given. */
export const DaysQuery = z.strictObject({
  city: CityParam.optional(),
  movie: SlugParam.optional(),
  cinema: SlugParam.optional(),
});

export const SearchQuery = z.strictObject({
  q: z
    .string()
    .transform((v) => v.trim().replace(/\s+/g, " ").toLowerCase())
    .pipe(z.string().min(2, "q must be 2-40 characters").max(40, "q must be 2-40 characters")),
  city: CityParam.optional(),
});

const HOUR: CachePolicy = { cdnTtl: 3600 };
const LIST: CachePolicy = { cdnTtl: 3600, swr: 86400 };
/** Routes whose answer without `date` is today's: cut to end at 00:00 PKT (see `today`). */
const SHOWTIMES: CachePolicy = { cdnTtl: 300, swr: 600, sie: 86400, today: true };

export const POLICIES = {
  "/api/v1/health": { schema: Empty, cache: "no-store" },
  "/api/v1/cities": { schema: Empty, cache: LIST },
  "/api/v1/cinemas": { schema: CinemasQuery, cache: LIST, cap: 200 },
  "/api/v1/cinemas/nearby": { schema: NearbyQuery, cache: HOUR, cap: 50 },
  "/api/v1/cinemas/:id": { schema: Empty, cache: HOUR },
  "/api/v1/cinemas/:id/showtimes": { schema: DateQuery, cache: SHOWTIMES, cap: 300 },
  "/api/v1/movies": { schema: CityDateQuery, cache: SHOWTIMES, cap: 200 },
  "/api/v1/movies/:slug": { schema: Empty, cache: HOUR },
  "/api/v1/movies/:slug/showtimes": { schema: CityDateQuery, cache: SHOWTIMES, cap: 300 },
  "/api/v1/coming-soon": { schema: Empty, cache: SHOWTIMES, cap: 200 },
  "/api/v1/days": { schema: DaysQuery, cache: SHOWTIMES, cap: MAX_DAYS_AHEAD + 1 },
  "/api/v1/search": { schema: SearchQuery, cache: { cdnTtl: 600 }, cap: 10 },
  "/api/v1/status": { schema: Empty, cache: { cdnTtl: 300 }, cap: 7 },
} as const satisfies Record<string, RoutePolicy>;

export type RouteKey = keyof typeof POLICIES;

/** Payload cap of a route (throws for a route without one: a programming error). */
export function capOf(route: RouteKey): number {
  const p: RoutePolicy = POLICIES[route];
  if (p.cap === undefined) throw new Error(`no cap for ${route}`);
  return p.cap;
}

/** The middleware for a route: validate the query, set cache headers, then a data ETag. */
export function policy(route: RouteKey): RequestHandler[] {
  const p: RoutePolicy = POLICIES[route];
  return [
    validateQuery(p.schema),
    p.cache === "no-store" ? noStore() : cacheHeaders(p.cache),
    ...(p.cache === "no-store" ? [] : [etag()]),
  ];
}

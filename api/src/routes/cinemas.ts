import { Router } from "express";
import type { Document } from "mongodb";
import { z } from "zod";
import { dbAccess } from "../db.js";
import { notFoundError } from "../lib/errors.js";
import { CityParam, dateParam, slugOr404 } from "../lib/params.js";
import { cinemaItem, movieItem, showtimeItem } from "../lib/serialize.js";
import { cacheHeaders } from "../middleware/cacheHeaders.js";
import { validateQuery } from "../middleware/validate.js";
import { BOUNDS, RADIUS_KM } from "../schemas/vocab.js";
import { MAX_SHOWTIMES, SHOWTIME_CACHE, showtimeWindow } from "./movies.js";

/**
 * Cinema endpoints (plan §9.1):
 * - `GET /api/v1/cinemas?city`: every enabled cinema. Edge 1 h, SWR 1 day.
 * - `GET /api/v1/cinemas/nearby?lat&lng&radiusKm&limit`: `$geoNear`, for API consumers;
 *   coordinates must already be snapped to the 0.05° grid (privacy, plan §3.2). Edge 1 h.
 * - `GET /api/v1/cinemas/:id`: one enabled cinema. Edge 1 h.
 * - `GET /api/v1/cinemas/:id/showtimes?date`: that cinema's shows on a PKT date, grouped by
 *   movie. Edge 5 min, SWR 10 min, stale-if-error 1 day.
 * Disabled cinemas are never returned (404).
 */
export const cinemasRouter = Router();

const ListQuery = z.strictObject({ city: CityParam.optional() });

const scrapedAt = (docs: Document[]): string | undefined =>
  docs
    .map((d) => d.lastScrapedAt as unknown)
    .filter((d): d is Date => d instanceof Date)
    .sort((a, b) => b.getTime() - a.getTime())[0]
    ?.toISOString();

cinemasRouter.get(
  "/api/v1/cinemas",
  validateQuery(ListQuery),
  cacheHeaders({ cdnTtl: 3600, swr: 86400 }),
  async (_req, res, next) => {
    try {
      const { city } = res.locals.query as z.infer<typeof ListQuery>;
      const db = await dbAccess.getDb();
      const docs = await db
        .collection("cinemas")
        .find({ enabled: true, ...(city ? { city } : {}) })
        .sort({ name: 1 })
        .toArray();
      const asOf = scrapedAt(docs);
      res.json({
        data: docs.map(cinemaItem),
        meta: { generatedAt: new Date().toISOString(), ...(asOf ? { dataAsOf: asOf } : {}) },
      });
    } catch (error) {
      next(error);
    }
  },
);

// --- /cinemas/nearby ------------------------------------------------------------------

/** A coordinate on the 0.05° grid: at most 2 decimals, a multiple of 0.05, in bounds. */
function snapped(min: number, max: number, name: string) {
  return z
    .string()
    .regex(/^-?\d{1,3}(\.\d{1,2})?$/, `${name} must have at most 2 decimal places`)
    .transform(Number)
    .refine((v) => Math.round(v * 100) % 5 === 0, `${name} must be a multiple of 0.05`)
    .refine((v) => v >= min && v <= max, `${name} is outside the service area`);
}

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

cinemasRouter.get(
  "/api/v1/cinemas/nearby",
  validateQuery(NearbyQuery),
  cacheHeaders({ cdnTtl: 3600 }),
  async (_req, res, next) => {
    try {
      const { lat, lng, radiusKm, limit } = res.locals.query as z.infer<typeof NearbyQuery>;
      const db = await dbAccess.getDb();
      const docs = await db
        .collection("cinemas")
        .aggregate<Document>([
          {
            $geoNear: {
              near: { type: "Point", coordinates: [lng, lat] },
              distanceField: "distanceM",
              maxDistance: radiusKm * 1000,
              spherical: true,
              query: { enabled: true },
            },
          },
          { $limit: limit },
        ])
        .toArray();
      res.json({
        data: docs.map((d) => ({
          ...cinemaItem(d),
          distanceKm: Math.round((Number(d.distanceM) / 1000) * 10) / 10,
        })),
        meta: { generatedAt: new Date().toISOString() },
      });
    } catch (error) {
      next(error);
    }
  },
);

// --- /cinemas/:id and /cinemas/:id/showtimes -------------------------------------------

async function enabledCinema(id: string): Promise<Document> {
  const db = await dbAccess.getDb();
  const doc = await db.collection("cinemas").findOne({ _id: id as never, enabled: true });
  if (doc === null) throw notFoundError("Cinema not found");
  return doc;
}

cinemasRouter.get(
  "/api/v1/cinemas/:id",
  validateQuery(z.strictObject({})),
  cacheHeaders({ cdnTtl: 3600 }),
  async (req, res, next) => {
    try {
      const doc = await enabledCinema(slugOr404(req.params.id, "Cinema not found"));
      const asOf = scrapedAt([doc]);
      res.json({
        data: cinemaItem(doc),
        meta: { generatedAt: new Date().toISOString(), ...(asOf ? { dataAsOf: asOf } : {}) },
      });
    } catch (error) {
      next(error);
    }
  },
);

const DateQuery = z.strictObject({ date: dateParam() });

cinemasRouter.get(
  "/api/v1/cinemas/:id/showtimes",
  validateQuery(DateQuery),
  cacheHeaders(SHOWTIME_CACHE),
  async (req, res, next) => {
    try {
      const cinema = await enabledCinema(slugOr404(req.params.id, "Cinema not found"));
      const { date } = res.locals.query as z.infer<typeof DateQuery>;
      const db = await dbAccess.getDb();
      const shows = await db
        .collection("showtimes")
        .find({ cinemaId: cinema._id, status: "active", startsAt: showtimeWindow(date) })
        .sort({ startsAt: 1, _id: 1 })
        .limit(MAX_SHOWTIMES)
        .toArray();
      const byMovie = new Map<string, Document[]>();
      for (const show of shows) {
        const key = String(show.movieId);
        byMovie.set(key, [...(byMovie.get(key) ?? []), show]);
      }
      const movies = await db
        .collection("movies")
        .find({ _id: { $in: shows.map((s) => s.movieId) } })
        .sort({ title: 1 })
        .toArray();
      const asOf = scrapedAt([cinema]);
      res.json({
        data: {
          cinema: cinemaItem(cinema),
          date,
          movies: movies.map((m) => ({
            movie: movieItem(m),
            showtimes: (byMovie.get(String(m._id)) ?? []).map(showtimeItem),
          })),
        },
        meta: { generatedAt: new Date().toISOString(), ...(asOf ? { dataAsOf: asOf } : {}) },
      });
    } catch (error) {
      next(error);
    }
  },
);

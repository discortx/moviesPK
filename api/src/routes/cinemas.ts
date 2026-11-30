import { Router } from "express";
import type { Document } from "mongodb";
import type { z } from "zod";
import { dbAccess } from "../db.js";
import { notFoundError } from "../lib/errors.js";
import { slugOr404 } from "../lib/params.js";
import { cinemaItem, movieItem, showtimeItem } from "../lib/serialize.js";
import { capOf, policy, type CinemasQuery, type DateQuery, type NearbyQuery } from "../policies.js";
import { showtimeWindow } from "./movies.js";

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

const scrapedAt = (docs: Document[]): string | undefined =>
  docs
    .map((d) => d.lastScrapedAt as unknown)
    .filter((d): d is Date => d instanceof Date)
    .sort((a, b) => b.getTime() - a.getTime())[0]
    ?.toISOString();

cinemasRouter.get("/api/v1/cinemas", ...policy("/api/v1/cinemas"), async (_req, res, next) => {
  try {
    const { city } = res.locals.query as z.infer<typeof CinemasQuery>;
    const db = await dbAccess.getDb();
    const docs = await db
      .collection("cinemas")
      .find({ enabled: true, ...(city ? { city } : {}) })
      .sort({ name: 1 })
      .limit(capOf("/api/v1/cinemas"))
      .toArray();
    const asOf = scrapedAt(docs);
    res.json({
      data: docs.map(cinemaItem),
      meta: { generatedAt: new Date().toISOString(), ...(asOf ? { dataAsOf: asOf } : {}) },
    });
  } catch (error) {
    next(error);
  }
});

// --- /cinemas/nearby ------------------------------------------------------------------

cinemasRouter.get(
  "/api/v1/cinemas/nearby",
  ...policy("/api/v1/cinemas/nearby"),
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
          { $limit: Math.min(limit, capOf("/api/v1/cinemas/nearby")) },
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
  ...policy("/api/v1/cinemas/:id"),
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

cinemasRouter.get(
  "/api/v1/cinemas/:id/showtimes",
  ...policy("/api/v1/cinemas/:id/showtimes"),
  async (req, res, next) => {
    try {
      const cinema = await enabledCinema(slugOr404(req.params.id, "Cinema not found"));
      const { date } = res.locals.query as z.infer<typeof DateQuery>;
      const db = await dbAccess.getDb();
      const shows = await db
        .collection("showtimes")
        .find({ cinemaId: cinema._id, status: "active", startsAt: showtimeWindow(date) })
        .sort({ startsAt: 1, _id: 1 })
        .limit(capOf("/api/v1/cinemas/:id/showtimes"))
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

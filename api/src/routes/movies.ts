import { Router } from "express";
import type { Document, ObjectId } from "mongodb";
import type { z } from "zod";
import { dbAccess } from "../db.js";
import { pktDayRange } from "../lib/dates.js";
import { notFoundError } from "../lib/errors.js";
import { slugOr404 } from "../lib/params.js";
import { cinemaItem, movieItem, showtimeItem } from "../lib/serialize.js";
import { capOf, policy, type CityDateQuery } from "../policies.js";
import { announcements } from "./comingSoon.js";

/**
 * `GET /api/v1/movies?city&date`, `GET /api/v1/movies/:slug` (detail, edge 1 h) and
 * `GET /api/v1/movies/:slug/showtimes?city&date`
 * (plan §9.1). `city` is optional on both lists: without it they cover every city (the
 * site's "All cities"). A show belongs to PKT day D when `D 00:00 PKT <= startsAt < D+1 00:00 PKT`;
 * for today the lower bound is "now", so past shows are hidden. Only `active` showtimes
 * of enabled cinemas are listed. Edge 5 min, SWR 10 min, stale-if-error 1 day.
 *
 * A movie's `languages` add the languages of its listed shows to the stored ones: the
 * scraper sets the stored list only from markers in a title ("(Punjabi)"), so it is nearly
 * always empty, while every show has its language (audit F-006).
 */
export const moviesRouter = Router();

export const MAX_SHOWTIMES = capOf("/api/v1/movies/:slug/showtimes");
type QueryValue = z.infer<typeof CityDateQuery>;

/**
 * The `startsAt` window for PKT day `date`, never before "now": past shows are hidden.
 * Today starts at now, a future day at its midnight, and yesterday (accepted for requests
 * that cross midnight, see `dateParam`) is empty.
 */
export function showtimeWindow(date: string, now = new Date()): { $gte: Date; $lt: Date } {
  const { start, end } = pktDayRange(date);
  return { $gte: now > start ? now : start, $lt: end };
}

/** Enabled cinemas in `city`, or in every city. */
const cinemaFilter = (city: string | undefined) => ({ enabled: true, ...(city ? { city } : {}) });

/** The stored languages and the shows' languages, once each, sorted. */
export function mergeLanguages(
  stored: unknown,
  fromShows: readonly string[] | undefined,
): string[] {
  const own = Array.isArray(stored) ? stored.filter((l): l is string => typeof l === "string") : [];
  return [...new Set([...own, ...(fromShows ?? [])])].sort();
}

async function enabledCinemaIds(city: string | undefined): Promise<string[]> {
  const db = await dbAccess.getDb();
  const docs = await db
    .collection("cinemas")
    .find(cinemaFilter(city), { projection: { _id: 1 } })
    .toArray();
  return docs.map((d) => String(d._id));
}

moviesRouter.get("/api/v1/movies", ...policy("/api/v1/movies"), async (_req, res, next) => {
  try {
    const { city, date } = res.locals.query as QueryValue;
    const db = await dbAccess.getDb();
    const cinemaIds = await enabledCinemaIds(city);
    const groups = await db
      .collection("showtimes")
      .aggregate<{
        _id: ObjectId;
        formats: string[];
        languages: string[];
        cinemaIds: string[];
        nextStartsAt: Date;
      }>([
        {
          $match: {
            cinemaId: { $in: cinemaIds },
            status: "active",
            startsAt: showtimeWindow(date),
          },
        },
        {
          $group: {
            _id: "$movieId",
            formats: { $addToSet: "$format" },
            languages: { $addToSet: "$language" },
            cinemaIds: { $addToSet: "$cinemaId" },
            // The earliest show in the window (from now, on today): the web's hero tie-break.
            nextStartsAt: { $min: "$startsAt" },
          },
        },
      ])
      .toArray();
    const byId = new Map(groups.map((g) => [g._id.toHexString(), g]));
    const movies = await db
      .collection("movies")
      .find({ _id: { $in: groups.map((g) => g._id) } })
      .sort({ title: 1 })
      .limit(capOf("/api/v1/movies"))
      .toArray();
    res.json({
      data: movies.map((m: Document) => {
        const g = byId.get((m._id as ObjectId).toHexString());
        return {
          ...movieItem(m),
          languages: mergeLanguages(m.languages, g?.languages),
          formats: [...(g?.formats ?? [])].sort(),
          cinemaIds: [...(g?.cinemaIds ?? [])].sort(),
          ...(g?.nextStartsAt ? { nextStartsAt: g.nextStartsAt.toISOString() } : {}),
        };
      }),
      meta: { generatedAt: new Date().toISOString() },
    });
  } catch (error) {
    next(error);
  }
});

moviesRouter.get(
  "/api/v1/movies/:slug/showtimes",
  ...policy("/api/v1/movies/:slug/showtimes"),
  async (req, res, next) => {
    try {
      const slug = slugOr404(req.params.slug, "Movie not found");
      const { city, date } = res.locals.query as QueryValue;
      const db = await dbAccess.getDb();
      const movie = await db.collection("movies").findOne({ slug });
      if (movie === null) throw notFoundError("Movie not found");

      const cinemas = await db
        .collection("cinemas")
        .find(cinemaFilter(city))
        .sort({ city: 1, name: 1 })
        .toArray();
      const shows = await db
        .collection("showtimes")
        .find({
          movieId: movie._id,
          cinemaId: { $in: cinemas.map((c) => String(c._id)) },
          status: "active",
          startsAt: showtimeWindow(date),
        })
        .sort({ startsAt: 1, _id: 1 })
        .limit(MAX_SHOWTIMES)
        .toArray();

      const byCinema = new Map<string, Document[]>();
      for (const show of shows) {
        const list = byCinema.get(String(show.cinemaId)) ?? [];
        list.push(show);
        byCinema.set(String(show.cinemaId), list);
      }
      res.json({
        data: {
          movie: movieItem(movie),
          ...(city ? { city } : {}),
          date,
          cinemas: cinemas
            .filter((c) => byCinema.has(String(c._id)))
            .map((c) => ({
              cinema: cinemaItem(c),
              showtimes: (byCinema.get(String(c._id)) ?? []).map(showtimeItem),
            })),
        },
        meta: { generatedAt: new Date().toISOString() },
      });
    } catch (error) {
      next(error);
    }
  },
);

moviesRouter.get(
  "/api/v1/movies/:slug",
  ...policy("/api/v1/movies/:slug"),
  async (req, res, next) => {
    try {
      const slug = slugOr404(req.params.slug, "Movie not found");
      const db = await dbAccess.getDb();
      const movie = await db.collection("movies").findOne({ slug });
      if (movie === null) throw notFoundError("Movie not found");
      // The languages of every show still to come, at any enabled cinema.
      const playing = await db.collection("showtimes").distinct("language", {
        movieId: movie._id,
        cinemaId: { $in: await enabledCinemaIds(undefined) },
        status: "active",
        startsAt: { $gte: new Date() },
      });
      // No showtimes yet: the dates the chains have announced for it (design.md M34).
      const soon =
        playing.length === 0
          ? (await announcements(db, movie._id)).get(movie._id.toHexString())
          : undefined;
      res.json({
        data: {
          ...movieItem(movie),
          languages: mergeLanguages(movie.languages, [...playing, ...(soon?.languages ?? [])]),
          ...(soon ? { announced: soon.announced } : {}),
        },
        meta: { generatedAt: new Date().toISOString() },
      });
    } catch (error) {
      next(error);
    }
  },
);

import { Router } from "express";
import { dbAccess } from "../db.js";
import { addDays, pktDate, pktDayRange } from "../lib/dates.js";
import { MAX_DAYS_AHEAD } from "../lib/params.js";
import { policy } from "../policies.js";

/**
 * `GET /api/v1/days?city&movie&cinema` (design.md §0.6, M7): the PKT dates from today to
 * today + 14 (`MAX_DAYS_AHEAD`) that have at least one show still to come, each with how many movies and
 * cinemas show something that day. Scoped like the lists: a city (or every city), and
 * optionally one movie (slug) or one cinema (id). Only enabled cinemas and active shows
 * count; today counts from now on. An unknown movie or cinema is an empty list, not a 404:
 * the page asking already handles its own 404.
 *
 * The site's day strip uses it to leave out later days with nothing on (Today and Tomorrow
 * always stay). Pages read it on the server, under their ISR, so it costs the browser
 * nothing. Edge 5 min, like the showtimes.
 */
export const daysRouter = Router();

interface DaysQuery {
  city?: string;
  movie?: string;
  cinema?: string;
}

daysRouter.get("/api/v1/days", ...policy("/api/v1/days"), async (_req, res, next) => {
  try {
    const { city, movie, cinema } = res.locals.query as DaysQuery;
    const db = await dbAccess.getDb();
    const now = new Date();
    const last = addDays(pktDate(now), MAX_DAYS_AHEAD);

    const cinemaIds = (
      await db
        .collection("cinemas")
        .find(
          { enabled: true, ...(city ? { city } : {}), ...(cinema ? { _id: cinema as never } : {}) },
          { projection: { _id: 1 } },
        )
        .toArray()
    ).map((d) => String(d._id));
    const movieDoc = movie
      ? await db.collection("movies").findOne({ slug: movie }, { projection: { _id: 1 } })
      : null;
    if (cinemaIds.length === 0 || (movie && !movieDoc)) {
      res.json({ data: [], meta: { generatedAt: now.toISOString() } });
      return;
    }

    const days = await db
      .collection("showtimes")
      .aggregate<{ _id: string; movies: number; cinemas: number }>([
        {
          $match: {
            cinemaId: { $in: cinemaIds },
            status: "active",
            startsAt: { $gte: now, $lt: pktDayRange(last).end },
            ...(movieDoc ? { movieId: movieDoc._id } : {}),
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$startsAt", timezone: "+05:00" },
            },
            movies: { $addToSet: "$movieId" },
            cinemas: { $addToSet: "$cinemaId" },
          },
        },
        { $project: { movies: { $size: "$movies" }, cinemas: { $size: "$cinemas" } } },
        { $sort: { _id: 1 } },
      ])
      .toArray();

    res.json({
      data: days.map((d) => ({ date: d._id, movies: d.movies, cinemas: d.cinemas })),
      meta: { generatedAt: now.toISOString() },
    });
  } catch (error) {
    next(error);
  }
});

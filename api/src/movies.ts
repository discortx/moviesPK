import type { Request, Response } from "express";
import type { ObjectId } from "mongodb";
import { allowOnly, isSlug, notFound, readCity, readDate, readSlug } from "./checks.js";
import { findCinemas } from "./cinemas.js";
import {
  addDays,
  MAX_DAYS_AHEAD,
  secondsUntilMidnight,
  showsOnDay,
  startOfDay,
  todayInPakistan,
} from "./dates.js";
import { getDb } from "./db.js";
import { formatCinema, formatMovie, formatShowtime, sendData } from "./format.js";
import type { MovieDoc, ShowtimeDoc } from "./types.js";

/** Lists change during the day, so keep them for 5 minutes and never past midnight. */
function listCacheSeconds(): number {
  return Math.min(300, secondsUntilMidnight());
}

async function findMovie(slug: string): Promise<MovieDoc> {
  if (!isSlug(slug)) throw notFound("Movie not found");
  const db = await getDb();
  const movie = await db.collection<MovieDoc>("movies").findOne({ slug });
  if (!movie) throw notFound("Movie not found");
  return movie;
}

/** Two lists joined, without repeats, sorted. */
function joinLists(first: string[] = [], second: string[] = []): string[] {
  return [...new Set([...first, ...second])].sort();
}

// GET /api/v1/movies?city=lahore&date=2026-12-26
export async function listMovies(req: Request, res: Response) {
  allowOnly(req, ["city", "date"]);
  const city = readCity(req);
  const date = readDate(req);
  const cinemas = await findCinemas(city);

  // Step 1: group that day's shows by movie.
  const db = await getDb();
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
          cinemaId: { $in: cinemas.map((cinema) => cinema._id) },
          status: "active",
          startsAt: showsOnDay(date),
        },
      },
      {
        $group: {
          _id: "$movieId",
          formats: { $addToSet: "$format" },
          languages: { $addToSet: "$language" },
          cinemaIds: { $addToSet: "$cinemaId" },
          nextStartsAt: { $min: "$startsAt" },
        },
      },
    ])
    .toArray();

  // Step 2: load those movies and add what we learned from their shows.
  const movies = await db
    .collection<MovieDoc>("movies")
    .find({ _id: { $in: groups.map((group) => group._id) } })
    .sort({ title: 1 })
    .limit(200)
    .toArray();
  const data = movies.map((movie) => {
    const group = groups.find((item) => item._id.equals(movie._id));
    return {
      ...formatMovie(movie),
      languages: joinLists(movie.languages, group?.languages),
      formats: joinLists(group?.formats),
      cinemaIds: joinLists(group?.cinemaIds),
      nextStartsAt: group?.nextStartsAt,
    };
  });
  sendData(res, data, listCacheSeconds());
}

// GET /api/v1/movies/belkis-2026
export async function getMovie(req: Request, res: Response) {
  allowOnly(req, []);
  const movie = await findMovie(String(req.params.slug));
  const cinemas = await findCinemas(undefined);

  const db = await getDb();
  const showLanguages: string[] = await db.collection("showtimes").distinct("language", {
    movieId: movie._id,
    cinemaId: { $in: cinemas.map((cinema) => cinema._id) },
    status: "active",
    startsAt: { $gte: new Date() },
  });
  const data = { ...formatMovie(movie), languages: joinLists(movie.languages, showLanguages) };
  sendData(res, data, 3600);
}

// GET /api/v1/movies/belkis-2026/showtimes?city=lahore&date=2026-12-26
export async function getMovieShowtimes(req: Request, res: Response) {
  allowOnly(req, ["city", "date"]);
  const city = readCity(req);
  const date = readDate(req);
  const movie = await findMovie(String(req.params.slug));
  const cinemas = await findCinemas(city);
  cinemas.sort((a, b) => (a.city < b.city ? -1 : a.city > b.city ? 1 : 0));

  const db = await getDb();
  const shows = await db
    .collection<ShowtimeDoc>("showtimes")
    .find({
      movieId: movie._id,
      cinemaId: { $in: cinemas.map((cinema) => cinema._id) },
      status: "active",
      startsAt: showsOnDay(date),
    })
    .sort({ startsAt: 1, _id: 1 })
    .limit(300)
    .toArray();

  const groups = cinemas
    .map((cinema) => ({
      cinema: formatCinema(cinema),
      showtimes: shows.filter((show) => show.cinemaId === cinema._id).map(formatShowtime),
    }))
    .filter((group) => group.showtimes.length > 0);
  sendData(res, { movie: formatMovie(movie), city, date, cinemas: groups }, listCacheSeconds());
}

// GET /api/v1/days?city=lahore&movie=belkis-2026&cinema=cinepax-packages-mall
// The dates that still have shows, with the number of movies and cinemas on each date.
export async function listDays(req: Request, res: Response) {
  allowOnly(req, ["city", "movie", "cinema"]);
  const city = readCity(req);
  const movieSlug = readSlug(req, "movie");
  const cinemaId = readSlug(req, "cinema");

  const db = await getDb();
  let cinemaIds = (await findCinemas(city)).map((cinema) => cinema._id);
  if (cinemaId) cinemaIds = cinemaIds.filter((id) => id === cinemaId);

  const lastDay = addDays(todayInPakistan(), MAX_DAYS_AHEAD);
  const filter: Record<string, unknown> = {
    cinemaId: { $in: cinemaIds },
    status: "active",
    startsAt: { $gte: new Date(), $lt: startOfDay(addDays(lastDay, 1)) },
  };
  if (movieSlug) {
    const movie = await db.collection<MovieDoc>("movies").findOne({ slug: movieSlug });
    if (!movie) return sendData(res, [], listCacheSeconds());
    filter.movieId = movie._id;
  }

  const days = await db
    .collection("showtimes")
    .aggregate<{ _id: string; movies: string[]; cinemas: string[] }>([
      { $match: filter },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$startsAt", timezone: "+05:00" } },
          movies: { $addToSet: "$movieId" },
          cinemas: { $addToSet: "$cinemaId" },
        },
      },
      { $sort: { _id: 1 } },
    ])
    .toArray();
  const data = days.map((day) => ({
    date: day._id,
    movies: day.movies.length,
    cinemas: day.cinemas.length,
  }));
  sendData(res, data, listCacheSeconds());
}

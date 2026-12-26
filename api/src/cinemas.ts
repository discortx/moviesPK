import type { Request, Response } from "express";
import { allowOnly, badRequest, isSlug, notFound, readCity, readDate, readText } from "./checks.js";
import { secondsUntilMidnight, showsOnDay } from "./dates.js";
import { getDb } from "./db.js";
import { formatCinema, formatMovie, formatShowtime, newestScrape, sendData } from "./format.js";
import type { CinemaDoc, MovieDoc, ShowtimeDoc } from "./types.js";

const ONE_HOUR = 3600;

/** The enabled cinemas in one city, or in every city, sorted by name. */
export async function findCinemas(city: string | undefined): Promise<CinemaDoc[]> {
  const db = await getDb();
  const filter = city ? { enabled: true, city } : { enabled: true };
  return db.collection<CinemaDoc>("cinemas").find(filter).sort({ name: 1 }).toArray();
}

async function findCinema(id: string): Promise<CinemaDoc> {
  if (!isSlug(id)) throw notFound("Cinema not found");
  const db = await getDb();
  const cinema = await db.collection<CinemaDoc>("cinemas").findOne({ _id: id, enabled: true });
  if (!cinema) throw notFound("Cinema not found");
  return cinema;
}

// GET /api/v1/cinemas?city=lahore
export async function listCinemas(req: Request, res: Response) {
  allowOnly(req, ["city"]);
  const cinemas = await findCinemas(readCity(req));
  sendData(res, cinemas.map(formatCinema), ONE_HOUR, newestScrape(cinemas));
}

// GET /api/v1/cinemas/cinepax-packages-mall
export async function getCinema(req: Request, res: Response) {
  allowOnly(req, []);
  const cinema = await findCinema(String(req.params.id));
  sendData(res, formatCinema(cinema), ONE_HOUR, cinema.lastScrapedAt);
}

// GET /api/v1/cinemas/cinepax-packages-mall/showtimes?date=2026-12-26
export async function getCinemaShowtimes(req: Request, res: Response) {
  allowOnly(req, ["date"]);
  const date = readDate(req);
  const cinema = await findCinema(String(req.params.id));

  const db = await getDb();
  const shows = await db
    .collection<ShowtimeDoc>("showtimes")
    .find({ cinemaId: cinema._id, status: "active", startsAt: showsOnDay(date) })
    .sort({ startsAt: 1, _id: 1 })
    .limit(300)
    .toArray();
  const movies = await db
    .collection<MovieDoc>("movies")
    .find({ _id: { $in: shows.map((show) => show.movieId) } })
    .sort({ title: 1 })
    .toArray();

  const groups = movies.map((movie) => ({
    movie: formatMovie(movie),
    showtimes: shows.filter((show) => show.movieId.equals(movie._id)).map(formatShowtime),
  }));
  const data = { cinema: formatCinema(cinema), date, movies: groups };
  sendData(res, data, Math.min(300, secondsUntilMidnight()), cinema.lastScrapedAt);
}

/** A latitude or longitude, rounded to 0.05 so an exact home address is never sent to us. */
function readCoordinate(req: Request, name: string, min: number, max: number): number {
  const text = readText(req, name) ?? "";
  if (!/^-?\d{1,3}(\.\d{1,2})?$/.test(text)) {
    throw badRequest(`${name} must be a number with at most 2 decimals`);
  }
  const value = Number(text);
  if (Math.round(value * 100) % 5 !== 0) throw badRequest(`${name} must be a multiple of 0.05`);
  if (value < min || value > max) throw badRequest(`${name} is outside Pakistan`);
  return value;
}

// GET /api/v1/cinemas/nearby?lat=31.5&lng=74.35&radiusKm=25&limit=20
export async function listNearbyCinemas(req: Request, res: Response) {
  allowOnly(req, ["lat", "lng", "radiusKm", "limit"]);
  const lat = readCoordinate(req, "lat", 23.6, 37.1);
  const lng = readCoordinate(req, "lng", 60.8, 77.9);
  const radiusKm = readText(req, "radiusKm") ?? "25";
  if (!["5", "10", "25", "50"].includes(radiusKm)) {
    throw badRequest("radiusKm must be 5, 10, 25 or 50");
  }
  const limit = readText(req, "limit") ?? "20";
  if (!/^\d{1,2}$/.test(limit) || Number(limit) < 1 || Number(limit) > 50) {
    throw badRequest("limit must be 1-50");
  }

  const db = await getDb();
  const cinemas = await db
    .collection("cinemas")
    .aggregate<CinemaDoc & { distanceM: number }>([
      {
        // Uses the "2dsphere" index and returns the nearest cinemas first.
        $geoNear: {
          near: { type: "Point", coordinates: [lng, lat] },
          distanceField: "distanceM",
          maxDistance: Number(radiusKm) * 1000,
          spherical: true,
          query: { enabled: true },
        },
      },
      { $limit: Number(limit) },
    ])
    .toArray();

  const data = cinemas.map((cinema) => ({
    ...formatCinema(cinema),
    distanceKm: Math.round(cinema.distanceM / 100) / 10,
  }));
  sendData(res, data, ONE_HOUR);
}

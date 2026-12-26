import type { Request, Response } from "express";
import { allowOnly, badRequest, readCity, readText } from "./checks.js";
import { findCinemas } from "./cinemas.js";
import { getDb } from "./db.js";
import { formatCinema, formatMovie, sendData } from "./format.js";
import type { MovieDoc } from "./types.js";

const MAX_RESULTS = 10;

/** Matches names with a word that starts with the search text: "aveng" finds "The Avengers". */
function wordStartsWith(text: string): RegExp {
  // Characters like "." and "*" have a special meaning in a pattern, so put "\" before them.
  const safeText = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[\\s\\-:'(])${safeText}`, "i");
}

// GET /api/v1/search?q=avengers&city=lahore
export async function search(req: Request, res: Response) {
  allowOnly(req, ["q", "city"]);
  const query = (readText(req, "q") ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  if (query.length < 2 || query.length > 40) throw badRequest("q must be 2-40 characters");
  const cinemas = await findCinemas(readCity(req));
  const pattern = wordStartsWith(query);

  // Only movies that still have a show are useful to a visitor.
  const db = await getDb();
  const showingIds = await db.collection("showtimes").distinct("movieId", {
    cinemaId: { $in: cinemas.map((cinema) => cinema._id) },
    status: "active",
    startsAt: { $gte: new Date() },
  });
  const movies = await db
    .collection<MovieDoc>("movies")
    .find({ _id: { $in: showingIds }, $or: [{ title: pattern }, { originalTitle: pattern }] })
    .sort({ title: 1 })
    .limit(MAX_RESULTS)
    .toArray();
  const matchingCinemas = cinemas.filter((cinema) => pattern.test(cinema.name));

  const data = {
    query,
    movies: movies.map(formatMovie),
    cinemas: matchingCinemas.slice(0, MAX_RESULTS).map(formatCinema),
  };
  sendData(res, data, 600);
}

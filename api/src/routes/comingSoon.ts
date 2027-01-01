import { Router } from "express";
import { ObjectId, type Db, type Document } from "mongodb";
import { dbAccess } from "../db.js";
import { pktDate } from "../lib/dates.js";
import { movieItem } from "../lib/serialize.js";
import { capOf, policy } from "../policies.js";
import { mergeLanguages } from "./movies.js";

/**
 * `GET /api/v1/coming-soon` (design.md M34): the movies cinema chains have announced that
 * have no showtimes yet, by release date. Each has every chain's own date (they can differ)
 * and `date`, the earliest. A movie leaves the list when its first showtimes are published,
 * or when its last announced date has passed. Edge 5 min, cut to end at 00:00 PKT.
 */
export const comingSoonRouter = Router();

export interface Announced {
  chain: string;
  date: string;
}

interface UpcomingDoc {
  chain: string;
  movieId: ObjectId;
  releaseDate: string;
  languages?: string[];
}

/** By date, then chain. */
const byDate = (a: Announced, b: Announced) =>
  a.date.localeCompare(b.date) || a.chain.localeCompare(b.chain);

/**
 * The announcements still to come, by movie id: one per chain (its earliest date, when it
 * lists a movie under two names), only chains with an enabled cinema.
 */
export async function announcements(
  db: Db,
  movieId?: ObjectId,
): Promise<Map<string, { announced: Announced[]; languages: string[] }>> {
  const [docs, chains] = await Promise.all([
    db
      .collection<UpcomingDoc>("upcoming")
      .find({
        releaseDate: { $gte: pktDate(new Date()) },
        ...(movieId ? { movieId } : {}),
      })
      .toArray(),
    db.collection("cinemas").distinct("chain", { enabled: true }),
  ]);
  const byMovie = new Map<string, { announced: Announced[]; languages: string[] }>();
  for (const doc of docs) {
    if (!chains.includes(doc.chain)) continue;
    const id = doc.movieId.toHexString();
    const entry = byMovie.get(id) ?? { announced: [], languages: [] };
    const same = entry.announced.find((a) => a.chain === doc.chain);
    if (same === undefined) entry.announced.push({ chain: doc.chain, date: doc.releaseDate });
    else if (doc.releaseDate < same.date) same.date = doc.releaseDate;
    entry.languages.push(...(doc.languages ?? []));
    byMovie.set(id, entry);
  }
  for (const entry of byMovie.values()) entry.announced.sort(byDate);
  return byMovie;
}

const titleKey = (movie: Document): string => String(movie.title).toLowerCase();

comingSoonRouter.get(
  "/api/v1/coming-soon",
  ...policy("/api/v1/coming-soon"),
  async (_req, res, next) => {
    try {
      const db = await dbAccess.getDb();
      const [byMovie, enabled] = await Promise.all([
        announcements(db),
        db.collection("cinemas").distinct("_id", { enabled: true }),
      ]);
      const playing = (await db.collection("showtimes").distinct("movieId", {
        cinemaId: { $in: enabled.map(String) },
        status: "active",
        startsAt: { $gte: new Date() },
      })) as ObjectId[];
      const playingIds = new Set(playing.map((id) => id.toHexString()));
      const movies = await db
        .collection("movies")
        .find({ _id: { $in: [...playing, ...[...byMovie.keys()].map((id) => new ObjectId(id))] } })
        .toArray();
      // A movie can be stored twice for a while, once per spelling, until both are matched.
      const showing = new Set(
        movies.filter((m) => playingIds.has((m._id as ObjectId).toHexString())).map(titleKey),
      );
      const data = movies
        .flatMap((m) => {
          const entry = byMovie.get((m._id as ObjectId).toHexString());
          const first = entry?.announced[0];
          if (!entry || !first || showing.has(titleKey(m))) return [];
          return [
            {
              ...movieItem(m),
              title: String(m.title),
              languages: mergeLanguages(m.languages, entry.languages),
              date: first.date,
              announced: entry.announced,
            },
          ];
        })
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            b.announced.length - a.announced.length ||
            a.title.localeCompare(b.title),
        )
        .slice(0, capOf("/api/v1/coming-soon"));
      res.json({ data, meta: { generatedAt: new Date().toISOString() } });
    } catch (error) {
      next(error);
    }
  },
);

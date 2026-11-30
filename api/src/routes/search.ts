import { Router } from "express";
import type { Document, ObjectId } from "mongodb";
import type { z } from "zod";
import { dbAccess } from "../db.js";
import { cinemaItem, movieItem } from "../lib/serialize.js";
import { capOf, policy, type SearchQuery } from "../policies.js";

/**
 * `GET /api/v1/search?q&city` (plan §9.1). `q` is trimmed, spaces collapsed, lowercased,
 * 2-40 characters. Movies: those with upcoming active shows (in `city` when given), found
 * by the text index on title/original title plus a word-prefix match on the title (so
 * "aveng" finds "Avengers"); cinemas: enabled ones whose name has a word starting with
 * `q`. At most 10 of each (20 results). `q` only ever reaches MongoDB as an escaped
 * string. Edge 10 min.
 */
export const searchRouter = Router();

export const MAX_EACH = capOf("/api/v1/search");

const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A word in `field` starts with `q` (case-insensitive). */
const wordPrefix = (q: string): RegExp => new RegExp(`(^|[\\s\\-:'(])${escapeRegex(q)}`, "i");

searchRouter.get("/api/v1/search", ...policy("/api/v1/search"), async (_req, res, next) => {
  try {
    const { q, city } = res.locals.query as z.infer<typeof SearchQuery>;
    const db = await dbAccess.getDb();

    const cinemaFilter = { enabled: true, ...(city ? { city } : {}) };
    const cinemaIds = (
      await db
        .collection("cinemas")
        .find(cinemaFilter, { projection: { _id: 1 } })
        .toArray()
    ).map((d) => String(d._id));
    const showing = (await db.collection("showtimes").distinct("movieId", {
      cinemaId: { $in: cinemaIds },
      status: "active",
      startsAt: { $gte: new Date() },
    })) as ObjectId[];

    const byText = await db
      .collection("movies")
      .find(
        { _id: { $in: showing }, $text: { $search: q } },
        { projection: { score: { $meta: "textScore" } } },
      )
      .sort({ score: { $meta: "textScore" } })
      .limit(MAX_EACH)
      .toArray();
    const byPrefix = await db
      .collection("movies")
      .find({ _id: { $in: showing }, title: wordPrefix(q) })
      .sort({ title: 1 })
      .limit(MAX_EACH)
      .toArray();
    const seen = new Set<string>();
    const movies: Document[] = [];
    for (const m of [...byText, ...byPrefix]) {
      const id = String(m._id);
      if (seen.has(id) || movies.length >= MAX_EACH) continue;
      seen.add(id);
      movies.push(m);
    }

    const cinemas = await db
      .collection("cinemas")
      .find({ ...cinemaFilter, name: wordPrefix(q) })
      .sort({ name: 1 })
      .limit(MAX_EACH)
      .toArray();

    res.json({
      data: { query: q, movies: movies.map(movieItem), cinemas: cinemas.map(cinemaItem) },
      meta: { generatedAt: new Date().toISOString() },
    });
  } catch (error) {
    next(error);
  }
});

import { Router } from "express";
import type { Document } from "mongodb";
import { z } from "zod";
import { dbAccess } from "../db.js";
import { cacheHeaders } from "../middleware/cacheHeaders.js";
import { validateQuery } from "../middleware/validate.js";

/**
 * `GET /api/v1/status` (plan §9.1, F9): per enabled cinema its health and last 7 runs.
 * Runs show type and summary only: the error `type`, and a `summary` of the stored
 * message cut to 120 characters; never the URL or the full text (plan P3-01). Served by
 * the `cinemaId_startedAt` index (P2-08). Edge 5 min.
 */
export const statusRouter = Router();

export const RUNS_PER_CINEMA = 7;
export const SUMMARY_MAX = 120;
const MAX_ERRORS = 3;

const iso = (v: unknown): string | undefined => (v instanceof Date ? v.toISOString() : undefined);

export function summarize(message: unknown): string {
  const text = String(message ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length <= SUMMARY_MAX ? text : `${text.slice(0, SUMMARY_MAX - 1)}…`;
}

function runItem(run: Document): Record<string, unknown> {
  const errors = (Array.isArray(run.errors) ? run.errors : []) as Document[];
  const finished = iso(run.finishedAt);
  return {
    job: run.job,
    status: run.status,
    startedAt: iso(run.startedAt),
    ...(finished ? { finishedAt: finished } : {}),
    errors: errors.slice(0, MAX_ERRORS).map((e) => ({
      type: String(e.type ?? "Error").slice(0, 60),
      summary: summarize(e.message),
    })),
  };
}

statusRouter.get(
  "/api/v1/status",
  validateQuery(z.strictObject({})),
  cacheHeaders({ cdnTtl: 300 }),
  async (_req, res, next) => {
    try {
      const db = await dbAccess.getDb();
      const cinemas = await db
        .collection("cinemas")
        .find({ enabled: true })
        .sort({ city: 1, name: 1 })
        .toArray();
      const data = await Promise.all(
        cinemas.map(async (c) => {
          const runs = await db
            .collection("scrape_runs")
            .find({ cinemaId: c._id })
            .sort({ startedAt: -1 })
            .limit(RUNS_PER_CINEMA)
            .toArray();
          const health = (c.health ?? {}) as Document;
          const lastSuccess = iso(health.lastSuccessAt);
          const lastScraped = iso(c.lastScrapedAt);
          return {
            id: c._id,
            name: c.name,
            city: c.city,
            status: health.status ?? "unknown",
            ...(lastSuccess ? { lastSuccessAt: lastSuccess } : {}),
            ...(lastScraped ? { lastScrapedAt: lastScraped } : {}),
            runs: runs.map(runItem),
          };
        }),
      );
      const newest = data
        .map((d) => d.lastScrapedAt)
        .filter((d): d is string => d !== undefined)
        .sort()
        .at(-1);
      res.json({
        data,
        meta: { generatedAt: new Date().toISOString(), ...(newest ? { dataAsOf: newest } : {}) },
      });
    } catch (error) {
      next(error);
    }
  },
);

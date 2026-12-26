import type { Request, Response } from "express";
import { allowOnly } from "./checks.js";
import { findCinemas } from "./cinemas.js";
import { getDb } from "./db.js";
import { newestScrape, sendData } from "./format.js";
import type { ScrapeRunDoc } from "./types.js";

// GET /api/v1/health: is the API running, and does the database answer?
export async function getHealth(req: Request, res: Response) {
  allowOnly(req, []);
  let databaseWorks = true;
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
  } catch {
    databaseWorks = false;
  }

  res.set("Cache-Control", "no-store");
  res.status(databaseWorks ? 200 : 503).json({
    data: {
      status: databaseWorks ? "ok" : "degraded",
      db: databaseWorks ? "ok" : "down",
      version: "0.1.0",
    },
    meta: { generatedAt: new Date() },
  });
}

function shorten(text: string): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length <= 120 ? oneLine : `${oneLine.slice(0, 119)}…`;
}

function formatRun(run: ScrapeRunDoc) {
  return {
    job: run.job,
    status: run.status,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    errors: (run.errors ?? []).slice(0, 3).map((error) => ({
      type: (error.type ?? "Error").slice(0, 60),
      summary: shorten(error.message ?? ""),
    })),
  };
}

// GET /api/v1/status: how the last 7 scraper runs went for each cinema.
export async function getStatus(req: Request, res: Response) {
  allowOnly(req, []);
  const cinemas = await findCinemas(undefined);
  cinemas.sort((a, b) => (a.city < b.city ? -1 : a.city > b.city ? 1 : 0));

  const db = await getDb();
  const data = await Promise.all(
    cinemas.map(async (cinema) => {
      const runs = await db
        .collection<ScrapeRunDoc>("scrape_runs")
        .find({ cinemaId: cinema._id })
        .sort({ startedAt: -1 })
        .limit(7)
        .toArray();
      return {
        id: cinema._id,
        name: cinema.name,
        city: cinema.city,
        status: cinema.health?.status ?? "unknown",
        lastSuccessAt: cinema.health?.lastSuccessAt,
        lastScrapedAt: cinema.lastScrapedAt,
        runs: runs.map(formatRun),
      };
    }),
  );
  sendData(res, data, 300, newestScrape(cinemas));
}

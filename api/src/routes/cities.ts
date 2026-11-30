import { Router } from "express";
import { CITIES } from "../lib/cities.js";
import { policy } from "../policies.js";

/** `GET /api/v1/cities` (plan §9.1): bundled list, no DB read; edge 1 h, SWR 1 day. */
export const citiesRouter = Router();

citiesRouter.get("/api/v1/cities", ...policy("/api/v1/cities"), (_req, res) => {
  res.json({ data: CITIES, meta: { generatedAt: new Date().toISOString() } });
});

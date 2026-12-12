import type { ErrorRequestHandler, RequestHandler } from "express";
import { ApiError, internalError, notFoundError } from "../lib/errors.js";
import { logger } from "../lib/log.js";

export const notFound: RequestHandler = (_req, _res, next) => {
  next(notFoundError());
};

/**
 * Headers a route's `cacheHeaders` sets before its handler runs. An error must not keep them:
 * the Vercel edge would cache a 404 or a 500 for the route's TTL (up to an hour) and serve it
 * to everyone. Dropping them also leaves a good cached answer in place for the edge's
 * `stale-if-error`, instead of replacing it with the error.
 */
const EDGE_CACHE_HEADERS = ["Vercel-CDN-Cache-Control", "x-vercel-enable-rewrite-caching", "ETag"];

/**
 * Every error leaves as the standard envelope (unexpected ones as a bare 500), never cached:
 * `Cache-Control: no-store` and no edge-cache headers.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const apiError = err instanceof ApiError ? err : internalError();
  if (!(err instanceof ApiError)) {
    logger.error(
      { path: req.path, error: err instanceof Error ? err.name : typeof err },
      "unhandled error",
    );
  }
  for (const name of EDGE_CACHE_HEADERS) res.removeHeader(name);
  res.set("Cache-Control", "no-store");
  res.status(apiError.status).json(apiError.toBody());
};

import type { RequestHandler } from "express";
import { secondsToPktMidnight } from "../lib/dates.js";

/** Edge cache policy for one route (plan §9.1, §9.2). */
export interface CachePolicy {
  /** Edge TTL in seconds. */
  cdnTtl: number;
  /** stale-while-revalidate in seconds. */
  swr?: number;
  /** stale-if-error in seconds. */
  sie?: number;
  /**
   * The answer without `date` is today's (PKT). A URL without `date` is one cache key for
   * every day, so such a response must not be served after 00:00 PKT: its edge TTL plus
   * stale-while-revalidate, and the browser max-age, are cut to end at midnight. Without
   * this, the empty list of 23:58 (no shows left today) was served until about 00:15.
   * A request with `date` has its own key per day and keeps the full policy.
   */
  today?: true;
}

const BROWSER_TTL = 60;

function cdnValue(ttl: number, swr: number | undefined, sie: number | undefined): string {
  const parts = [`max-age=${ttl}`];
  if (swr !== undefined) parts.push(`stale-while-revalidate=${swr}`);
  if (sie !== undefined) parts.push(`stale-if-error=${sie}`);
  return parts.join(", ");
}

/**
 * Sets the plan §9.2 cache headers: `Vercel-CDN-Cache-Control` for the Vercel edge,
 * `Cache-Control: public, max-age=60` for browsers, and `x-vercel-enable-rewrite-caching: 1`
 * so the response is cached when reached through the web project's rewrite.
 */
export function cacheHeaders(policy: CachePolicy): RequestHandler {
  const full = cdnValue(policy.cdnTtl, policy.swr, policy.sie);
  return (req, res, next) => {
    let cdn = full;
    let browser = BROWSER_TTL;
    if (policy.today && req.query.date === undefined) {
      const left = secondsToPktMidnight(new Date());
      const ttl = Math.min(policy.cdnTtl, left);
      const swr = policy.swr === undefined ? undefined : Math.min(policy.swr, left - ttl);
      cdn = cdnValue(ttl, swr, policy.sie);
      browser = Math.min(BROWSER_TTL, left);
    }
    res.set("Vercel-CDN-Cache-Control", cdn);
    res.set("Cache-Control", `public, max-age=${browser}`);
    res.set("x-vercel-enable-rewrite-caching", "1");
    next();
  };
}

/** `/health` only (plan §9.2): never cached anywhere. */
export function noStore(): RequestHandler {
  return (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  };
}

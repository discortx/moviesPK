import type { Diagnosis } from "./diagnosis.ts";

/** Tier numbers, cheapest first. See README "Tiers". */
export type TierId = 0 | 1 | 2 | 3 | 4;

export const TIER_NAMES: Record<TierId, string> = {
  0: "direct",
  1: "crw-http",
  2: "crw-render",
  3: "trawl",
  4: "trawl-proxy",
};

export interface TierRequest {
  url: string;
  /** Headers forwarded to the target (already filtered). */
  headers: Record<string, string>;
  userAgent: string;
  timeoutMs: number;
  /** Extra wait after load for JS-rendered content (browser tiers). */
  waitForMs: number;
  /** CSS selector to wait for before reading HTML (browser tiers that support it). */
  waitForSelector?: string;
  sessionId?: string;
  /** scrape.do geoCode; only used when the proxy URL template has a {geo} slot. */
  geoCode?: string;
  /** The page is known to need a real browser (render=true, or an earlier tier saw a JS shell). */
  forceBrowser?: boolean;
}

export interface TierResult {
  /** HTTP status of the target page as the tier saw it; null when the tier could not tell. */
  status: number | null;
  finalUrl: string;
  html: string;
  /** Markdown when the tier produced it natively (fastcrw); otherwise converted on demand. */
  markdown: string | null;
  headers: Record<string, string>;
  /** Which engine actually produced the page (e.g. "http", "lightpanda", "trawl:tier3"). */
  renderedWith: string;
  ms: number;
}

export interface Tier {
  id: TierId;
  name: string;
  /** False when the tier is not configured (no CRW_URL, no TRAWL_URL, no proxy). */
  available(): boolean;
  /** Timeout this tier gets when neither the request nor a host rule set one (still capped by the budget). */
  defaultTimeoutFloorMs?: number;
  fetch(req: TierRequest): Promise<TierResult>;
}

/** Thrown by a tier when the tier itself failed (network, upstream engine error), not the target. */
export class TierError extends Error {
  constructor(
    message: string,
    readonly retryable = true,
  ) {
    super(message);
    this.name = "TierError";
  }
}

export type Verdict =
  | "ok"
  | "not_found"
  | "soft_not_found"
  | "challenge"
  | "blocked"
  | "rate_limited"
  | "server_error"
  | "needs_js"
  | "thin"
  | "tier_error";

/** Verdicts that end the waterfall: escalating would not change the answer. */
export const FINAL_VERDICTS: ReadonlySet<Verdict> = new Set(["ok", "not_found", "soft_not_found"]);

export interface Attempt {
  tier: TierId;
  name: string;
  verdict: Verdict;
  reason: string;
  status: number | null;
  ms: number;
  /** Anti-bot vendor seen on a wall or block page (cloudflare, datadome, ...). */
  vendor?: string;
  /** The page says the IP is blocked (Cloudflare 1020, "you have been blocked", ...). */
  ipBlocked?: boolean;
  /** The page says the country is blocked (451, "Country Not Found", ...). */
  geoBlocked?: boolean;
}

export interface ScrapeRequest {
  url: string;
  render?: boolean;
  super?: boolean;
  /** Skip cheaper tiers (native extension; scrape.do has no equivalent). */
  minTier?: TierId;
  maxTier?: TierId;
  headers?: Record<string, string>;
  timeoutMs?: number;
  waitForMs?: number;
  waitForSelector?: string;
  sessionId?: string;
  geoCode?: string;
  noCache?: boolean;
}

export interface ScrapeOutcome {
  ok: boolean;
  verdict: Verdict;
  reason: string;
  /** Final target status (the last tier's view), or null when no tier reached the target. */
  status: number | null;
  tier: TierId | null;
  tierName: string | null;
  renderedWith: string | null;
  finalUrl: string;
  html: string;
  markdown: string | null;
  attempts: Attempt[];
  ms: number;
  cached: boolean;
  /** Why it failed and what to try next, or what is worth knowing about a success. Absent when nothing is. */
  diagnosis?: Diagnosis;
  /** Informational notes that never change the result, e.g. "robots_disallowed_fetched_under_noc". */
  notes?: string[];
}

/**
 * Typed API client (plan §9.2, §9.3). Two explicit variants rather than "is this the
 * server?" detection:
 * - {@link serverGet} for server components and ISR: the API project's production domain
 *   (`API_ORIGIN`) with a `revalidate` matching the API's edge cache, or {@link FRESH}.
 * - {@link browserGet} for client components (TanStack Query): the same-origin
 *   `/api/v1/...` rewrite (next.config.ts), so the browser contacts no other origin.
 * Server pages use {@link serverGetOrNull} and render a fallback instead of failing.
 */

import type { City, Envelope } from "./types";

export type { City } from "./types";

export function apiOrigin(): string | null {
  const origin = process.env.API_ORIGIN?.trim().replace(/\/+$/, "");
  return origin ? origin : null;
}

const relative = (path: string): string => `/api/v1/${path.replace(/^\/+/, "")}`;

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

async function getJson<T>(url: string, init: RequestInit, path: string): Promise<Envelope<T>> {
  const res = await fetch(url, init);
  if (!res.ok) throw new ApiRequestError(res.status, `API ${res.status} for ${path}`);
  return (await res.json()) as Envelope<T>;
}

/**
 * `revalidate` for showtimes, days and status on a page rendered per request: no copy in Next,
 * only the API's edge cache (showtimes: at most 15 minutes old). On such a page Next answers
 * from an expired copy first, whatever its age, and refreshes it for the next visitor: the first
 * one after a quiet night saw times up to 18 hours old (QA-04). An ISR page waits for fresh data
 * when it is rebuilt, so it keeps its period.
 */
export const FRESH = 0;

/** A visitor waits for a {@link FRESH} answer, so an API that hangs must not hold the page. */
const FRESH_TIMEOUT_MS = 8_000;

/** Server side: `API_ORIGIN` + path, cached by Next for `revalidate` seconds. */
export function serverGet<T>(path: string, revalidate: number): Promise<Envelope<T>> {
  const origin = apiOrigin();
  if (origin === null) return Promise.reject(new ApiRequestError(0, "API_ORIGIN is not set"));
  const init = {
    next: { revalidate },
    ...(revalidate === FRESH ? { signal: AbortSignal.timeout(FRESH_TIMEOUT_MS) } : {}),
  };
  return getJson<T>(`${origin}${relative(path)}`, init as RequestInit, path);
}

/** Server side, for pages: `null` instead of an error. */
export async function serverGetOrNull<T>(
  path: string,
  revalidate: number,
): Promise<Envelope<T> | null> {
  try {
    return await serverGet<T>(path, revalidate);
  } catch {
    return null;
  }
}

/** Browser side: the same-origin rewrite. Throws {@link ApiRequestError}. */
export function browserGet<T>(path: string): Promise<Envelope<T>> {
  return getJson<T>(relative(path), {}, path);
}

function isCity(value: unknown): value is City {
  if (typeof value !== "object" || value === null) return false;
  const c = value as Record<string, unknown>;
  const center = c.center as Record<string, unknown> | undefined;
  return (
    typeof c.slug === "string" &&
    typeof c.name === "string" &&
    typeof center?.lat === "number" &&
    typeof center.lng === "number" &&
    typeof c.defaultRadiusKm === "number"
  );
}

/** `GET /api/v1/cities`, revalidated hourly like the API's edge cache. */
export async function fetchCities(): Promise<City[] | null> {
  const body = await serverGetOrNull<unknown>("cities", 3600);
  const data = body?.data;
  return Array.isArray(data) && data.every(isCity) ? data : null;
}

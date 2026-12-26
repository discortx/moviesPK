import type { Request } from "express";
import { CITIES } from "./cities.js";
import { addDays, isDate, MAX_DAYS_AHEAD, todayInPakistan } from "./dates.js";

// Checks for the values that visitors send in the URL.
// Every value is checked here before it is used in a database query.

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function badRequest(message: string): HttpError {
  return new HttpError(400, "bad_request", message);
}

export function notFound(message: string): HttpError {
  return new HttpError(404, "not_found", message);
}

/** Refuse any query parameter that the route does not use. */
export function allowOnly(req: Request, names: string[]): void {
  for (const name of Object.keys(req.query)) {
    if (!names.includes(name)) throw badRequest(`Unknown parameter: ${name}`);
  }
}

/** One query parameter as text, or undefined when it is missing. */
export function readText(req: Request, name: string): string | undefined {
  const value = req.query[name];
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw badRequest(`${name} must be given once`);
  return value;
}

export function readCity(req: Request): string | undefined {
  const slug = readText(req, "city");
  if (slug === undefined) return undefined;
  if (!CITIES.some((city) => city.slug === slug)) throw badRequest("Unknown city");
  return slug;
}

/** The chosen date, or today when there is none. */
export function readDate(req: Request): string {
  const today = todayInPakistan();
  const date = readText(req, "date") ?? today;
  if (!isDate(date)) throw badRequest("date must be YYYY-MM-DD");

  // Yesterday is allowed because a request can be sent just before midnight and arrive after it.
  const first = addDays(today, -1);
  const last = addDays(today, MAX_DAYS_AHEAD);
  if (date < first || date > last) {
    throw badRequest(`date must be between ${first} and ${last}`);
  }
  return date;
}

/** Slugs look like "cinepax-packages-mall": small letters, numbers and dashes. */
export function isSlug(text: string): boolean {
  return text.length <= 80 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(text);
}

export function readSlug(req: Request, name: string): string | undefined {
  const slug = readText(req, name);
  if (slug !== undefined && !isSlug(slug)) throw badRequest(`${name} is not valid`);
  return slug;
}

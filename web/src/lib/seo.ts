/**
 * SEO helpers (plan §9.3 "SEO", P3-10): absolute URLs from `NEXT_PUBLIC_SITE_URL`, and
 * schema.org JSON-LD for `Movie`, `MovieTheater` and `ScreeningEvent`. JSON-LD is
 * serialized with `JSON.stringify` and every `<` escaped (plus U+2028/U+2029), so no value
 * from the data can close the <script> element.
 */

import { certification } from "./schedule";
import { posterUrl } from "./images";
import { localPath, urduEnabled, type Locale } from "./locale";
import type { Cinema, Movie, Showtime } from "./types";

const FALLBACK_SITE = "http://localhost:3000";

/**
 * The site's public origin: `NEXT_PUBLIC_SITE_URL` when set; otherwise, on Vercel, the
 * project's production domain (`VERCEL_PROJECT_PRODUCTION_URL`, a system variable without
 * the scheme), so sitemap, robots and canonical URLs never point at localhost in a
 * deployment (found in P4-01: the variable was missing); localhost only for local runs.
 * Server-side only (sitemap, robots, metadata, JSON-LD).
 */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const url = explicit || (vercel ? `https://${vercel}` : FALLBACK_SITE);
  return url.replace(/\/+$/, "");
}

export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

/** A page's address in each language, for search engines; `x-default` is English. */
export function languageLinks(path: string): Record<string, string> | undefined {
  if (!urduEnabled()) return undefined;
  return { "en-PK": path, "ur-PK": localPath("ur", path), "x-default": path };
}

/** A page's own address and its pair in the other language (`path` is the plain address). */
export function alternatesOf(locale: Locale, path: string) {
  const languages = languageLinks(path);
  return { canonical: localPath(locale, path), ...(languages ? { languages } : {}) };
}

/**
 * A meta description at most `max` characters long, cut at a word boundary with an ellipsis
 * so search results never show half a word.
 */
export function metaDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, "")}…`;
}

export type JsonLd = Record<string, unknown>;

// U+2028/U+2029 end a line in older JavaScript parsers; built from code points so this
// source file stays plain ASCII.
const LINE_SEPARATOR = new RegExp(String.fromCharCode(0x2028), "g");
const PARAGRAPH_SEPARATOR = new RegExp(String.fromCharCode(0x2029), "g");

/** Safe inside <script type="application/ld+json">. */
export function serializeJsonLd(data: JsonLd | JsonLd[]): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(LINE_SEPARATOR, "\\u2028")
    .replace(PARAGRAPH_SEPARATOR, "\\u2029");
}

/** ISO 8601 duration, e.g. 140 min → "PT2H20M". */
export function isoDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `PT${h ? `${h}H` : ""}${m || !h ? `${m}M` : ""}`;
}

const LANGUAGE_TAGS: Record<string, string> = {
  ur: "ur",
  en: "en",
  pa: "pa",
  hi: "hi",
  ps: "ps",
  sd: "sd",
};

export function movieJsonLd(movie: Movie): JsonLd {
  const image = movie.poster ? posterUrl(movie.poster.key, 342) : null;
  return {
    "@context": "https://schema.org",
    "@type": "Movie",
    "@id": absoluteUrl(`/movies/${movie.slug}#film`),
    name: movie.title,
    url: absoluteUrl(`/movies/${movie.slug}`),
    ...(movie.originalTitle && movie.originalTitle !== movie.title
      ? { alternateName: movie.originalTitle }
      : {}),
    ...(movie.synopsis ? { description: movie.synopsis } : {}),
    ...(movie.releaseDate ? { datePublished: movie.releaseDate } : {}),
    ...(movie.runtimeMin ? { duration: isoDuration(movie.runtimeMin) } : {}),
    ...(movie.genres.length ? { genre: movie.genres } : {}),
    ...(certification(movie.rating.certification)
      ? { contentRating: certification(movie.rating.certification) }
      : {}),
    ...(image ? { image } : {}),
  };
}

export function theaterJsonLd(cinema: Cinema): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "MovieTheater",
    "@id": absoluteUrl(`/cinemas/${cinema.id}#theater`),
    name: cinema.name,
    url: absoluteUrl(`/cinemas/${cinema.id}`),
    address: {
      "@type": "PostalAddress",
      streetAddress: cinema.address,
      addressCountry: "PK",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: cinema.location.lat,
      longitude: cinema.location.lng,
    },
    ...(cinema.phone ? { telephone: cinema.phone } : {}),
    sameAs: cinema.websiteUrl,
  };
}

/** At most this many ScreeningEvents per page (a day at one cinema is far below it). */
export const MAX_EVENTS = 60;

export function screeningEventsJsonLd(
  cinema: Cinema,
  programme: readonly { movie: Movie; showtimes: Showtime[] }[],
): JsonLd[] {
  const events: JsonLd[] = [];
  for (const { movie, showtimes } of programme) {
    for (const show of showtimes) {
      if (events.length >= MAX_EVENTS) return events;
      const lang = LANGUAGE_TAGS[show.language];
      events.push({
        "@context": "https://schema.org",
        "@type": "ScreeningEvent",
        name: `${movie.title} at ${cinema.name}`,
        startDate: show.startsAt,
        ...(show.endsAt ? { endDate: show.endsAt } : {}),
        eventStatus: "https://schema.org/EventScheduled",
        location: {
          "@type": "MovieTheater",
          "@id": absoluteUrl(`/cinemas/${cinema.id}#theater`),
          name: cinema.name,
        },
        workPresented: {
          "@type": "Movie",
          "@id": absoluteUrl(`/movies/${movie.slug}#film`),
          name: movie.title,
          url: absoluteUrl(`/movies/${movie.slug}`),
        },
        videoFormat: show.format,
        ...(lang ? { inLanguage: lang } : {}),
        ...(show.bookingUrl ? { offers: { "@type": "Offer", url: show.bookingUrl } } : {}),
      });
    }
  }
  return events;
}

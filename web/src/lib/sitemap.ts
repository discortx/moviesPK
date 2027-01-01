import type { MetadataRoute } from "next";
import { ApiRequestError, apiOrigin, serverGet } from "./api";
import { CITIES } from "./cities";
import { absoluteUrl, languageLinks } from "./seo";
import { addDays, pktDate } from "./time";
import type { Cinema, Movie, MovieListItem } from "./types";

/**
 * `/sitemap.xml` (plan §9.3, P3-10), served by `app/sitemap-feed/route.ts`: the home page, every
 * city, the cinema list, every enabled cinema, every movie showing today or tomorrow in any
 * city and every announced one (M34), with absolute URLs from `NEXT_PUBLIC_SITE_URL`.
 * Every page is listed in both languages, each naming the other.
 * Rebuilt at most hourly. Throw on an incomplete refresh so ISR can retain its last good XML.
 * With no `API_ORIGIN` at all (CI's plain `next build`) there is nothing to ask and no good XML
 * to protect: list the pages that need no API, so the build passes.
 *
 * The movie lists name their PKT date. Without one, `movies?city=X` is a single cache key
 * for every day, at the edge and in Next's fetch cache. On 2026-12-18 the empty list of
 * 23:5x (no shows left that day) was still being served after 00:00, and the sitemap had
 * no movies. Tomorrow is listed too, because a sitemap built late in the evening, when
 * today has no shows left, is kept for up to an hour.
 */
const FEED_REVALIDATE = 3600;

/** Every cinema ID and movie slug to list; throws when any feed fails or is malformed. */
async function inventory(): Promise<{ cinemaIds: Set<string>; movieSlugs: Set<string> }> {
  const today = pktDate();
  const dates = [today, addDays(today, 1)];
  const [cinemas, ...lists] = await Promise.all([
    serverGet<Cinema[]>("cinemas", FEED_REVALIDATE),
    // An API from before this route (the two deploy side by side) has nothing announced.
    serverGet<Movie[]>("coming-soon", FEED_REVALIDATE).catch((error: unknown) => {
      if (error instanceof ApiRequestError && error.status === 404) return { data: [] };
      throw error;
    }),
    ...CITIES.flatMap((c) =>
      dates.map((d) =>
        serverGet<MovieListItem[]>(`movies?city=${c.slug}&date=${d}`, FEED_REVALIDATE),
      ),
    ),
  ]);

  function key(value: unknown): string {
    if (typeof value !== "string" || value.length > 80 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value))
      throw new Error("Invalid sitemap identity");
    return value;
  }
  if (![cinemas, ...lists].every((feed) => Array.isArray(feed.data)))
    throw new Error("Incomplete sitemap inventory");
  const cinemaIds = new Set(cinemas.data.map((c) => key(c.id)));
  const movieSlugs = new Set<string>();
  for (const list of lists) for (const m of list.data) movieSlugs.add(key(m.slug));
  return { cinemaIds, movieSlugs };
}

export async function sitemapEntries(): Promise<MetadataRoute.Sitemap> {
  const { cinemaIds, movieSlugs } =
    apiOrigin() === null
      ? { cinemaIds: new Set<string>(), movieSlugs: new Set<string>() }
      : await inventory();

  const pages = [
    { path: "/", changeFrequency: "hourly" as const, priority: 1 },
    ...CITIES.map((c) => ({
      path: `/${c.slug}`,
      changeFrequency: "hourly" as const,
      priority: 0.9,
    })),
    // One entry each: `?city=`, `?date=` and the filters only narrow them (canonical).
    { path: "/movies", changeFrequency: "hourly" as const, priority: 0.8 },
    { path: "/coming-soon", changeFrequency: "daily" as const, priority: 0.8 },
    { path: "/cinemas", changeFrequency: "hourly" as const, priority: 0.8 },
    ...[...cinemaIds].map((id) => ({
      path: `/cinemas/${id}`,
      changeFrequency: "hourly" as const,
      priority: 0.7,
    })),
    ...[...movieSlugs].sort().map((slug) => ({
      path: `/movies/${slug}`,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
  return pages.flatMap(({ path, ...rest }) => {
    const links = languageLinks(path);
    if (!links) return [{ url: absoluteUrl(path), ...rest }];
    const languages = Object.fromEntries(
      Object.entries(links).map(([lang, href]) => [lang, absoluteUrl(href)]),
    );
    return [path, links["ur-PK"]!].map((p) => ({
      url: absoluteUrl(p),
      ...rest,
      alternates: { languages },
    }));
  });
}

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The entries as XML, in the form Next's own `app/sitemap.ts` writes. */
export async function sitemapXml(): Promise<string> {
  const entries = await sitemapEntries();
  const urls = entries.map(({ url, alternates, changeFrequency, priority }) =>
    [
      "<url>",
      `<loc>${escapeXml(url)}</loc>`,
      ...Object.entries(alternates?.languages ?? {}).map(
        ([lang, href]) =>
          `<xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(String(href))}" />`,
      ),
      `<changefreq>${changeFrequency}</changefreq>`,
      `<priority>${priority}</priority>`,
      "</url>",
    ].join("\n"),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    "</urlset>\n",
  ].join("\n");
}

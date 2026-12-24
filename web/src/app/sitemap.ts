import type { MetadataRoute } from "next";
import { serverGetOrNull } from "../lib/api";
import { CITIES } from "../lib/cities";
import { absoluteUrl, languageLinks } from "../lib/seo";
import { addDays, pktDate } from "../lib/time";
import type { Cinema, MovieListItem } from "../lib/types";

/**
 * `/sitemap.xml` (plan §9.3, P3-10): the home page, every city, the cinema list, every enabled
 * cinema and every movie showing today or tomorrow in any city, with absolute URLs from
 * `NEXT_PUBLIC_SITE_URL`.
 * Every page is listed in both languages, each naming the other.
 * Rebuilt at most hourly. If the API is down, the static entries are still listed.
 *
 * The movie lists name their PKT date. Without one, `movies?city=X` is a single cache key
 * for every day, at the edge and in Next's fetch cache. On 2026-12-18 the empty list of
 * 23:5x (no shows left that day) was still being served after 00:00, and the sitemap had
 * no movies. Tomorrow is listed too, because a sitemap built late in the evening, when
 * today has no shows left, is kept for up to an hour.
 */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const today = pktDate();
  const dates = [today, addDays(today, 1)];
  const [cinemas, ...perCity] = await Promise.all([
    serverGetOrNull<Cinema[]>("cinemas", 3600),
    ...CITIES.flatMap((c) =>
      dates.map((d) => serverGetOrNull<MovieListItem[]>(`movies?city=${c.slug}&date=${d}`, 3600)),
    ),
  ]);

  const movieSlugs = new Set<string>();
  for (const list of perCity) for (const m of list?.data ?? []) movieSlugs.add(m.slug);

  const pages = [
    { path: "/", changeFrequency: "hourly" as const, priority: 1 },
    ...CITIES.map((c) => ({
      path: `/${c.slug}`,
      changeFrequency: "hourly" as const,
      priority: 0.9,
    })),
    // One entry each: `?city=`, `?date=` and the filters only narrow them (canonical).
    { path: "/movies", changeFrequency: "hourly" as const, priority: 0.8 },
    { path: "/cinemas", changeFrequency: "hourly" as const, priority: 0.8 },
    ...(cinemas?.data ?? []).map((c) => ({
      path: `/cinemas/${c.id}`,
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

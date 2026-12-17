import type { MetadataRoute } from "next";
import { serverGetOrNull } from "../lib/api";
import { CITIES } from "../lib/cities";
import { absoluteUrl } from "../lib/seo";
import type { Cinema, MovieListItem } from "../lib/types";

/**
 * `/sitemap.xml` (plan §9.3, P3-10): the home page, every city, the cinema list, every enabled
 * cinema and every movie showing today in any city, with absolute URLs from
 * `NEXT_PUBLIC_SITE_URL`.
 * Rebuilt at most hourly. If the API is down, the static entries are still listed.
 */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [cinemas, ...perCity] = await Promise.all([
    serverGetOrNull<Cinema[]>("cinemas", 3600),
    ...CITIES.map((c) => serverGetOrNull<MovieListItem[]>(`movies?city=${c.slug}`, 3600)),
  ]);

  const movieSlugs = new Set<string>();
  for (const list of perCity) for (const m of list?.data ?? []) movieSlugs.add(m.slug);

  return [
    { url: absoluteUrl("/"), changeFrequency: "hourly", priority: 1 },
    ...CITIES.map((c) => ({
      url: absoluteUrl(`/${c.slug}`),
      changeFrequency: "hourly" as const,
      priority: 0.9,
    })),
    // One entry each: `?city=`, `?date=` and the filters only narrow them (canonical).
    { url: absoluteUrl("/movies"), changeFrequency: "hourly", priority: 0.8 },
    { url: absoluteUrl("/cinemas"), changeFrequency: "hourly", priority: 0.8 },
    ...(cinemas?.data ?? []).map((c) => ({
      url: absoluteUrl(`/cinemas/${c.id}`),
      changeFrequency: "hourly" as const,
      priority: 0.7,
    })),
    ...[...movieSlugs].sort().map((slug) => ({
      url: absoluteUrl(`/movies/${slug}`),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}

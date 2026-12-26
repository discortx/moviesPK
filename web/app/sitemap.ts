import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getData } from "@/lib/api";
import { CITIES } from "@/lib/cities";
import { dateInPakistan } from "@/lib/dates";
import { siteUrl } from "@/lib/site";
import type { Cinema, MovieListItem } from "@/lib/types";

/** /sitemap.xml: the list of our pages, for search engines. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [cinemas, today, tomorrow] = await Promise.all([
    getData<Cinema[]>("/cinemas"),
    getData<MovieListItem[]>(`/movies?date=${dateInPakistan()}`),
    getData<MovieListItem[]>(`/movies?date=${dateInPakistan(1)}`),
  ]);
  const movieSlugs = new Set([...today, ...tomorrow].map((movie) => movie.slug));

  const paths = [
    "/",
    "/movies",
    "/cinemas",
    ...CITIES.map((city) => `/${city.slug}`),
    ...cinemas.map((cinema) => `/cinemas/${cinema.id}`),
    ...[...movieSlugs].map((slug) => `/movies/${slug}`),
  ];
  return paths.map((path) => ({ url: siteUrl() + path }));
}

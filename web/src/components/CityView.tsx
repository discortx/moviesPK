import { Suspense } from "react";
import { serverGetOrNull } from "../lib/api";
import type { City } from "../lib/cities";
import { asOfLabel } from "../lib/time";
import type { Cinema, MovieListItem } from "../lib/types";
import { CityPanel } from "./CityPanel";
import { MovieGrid, StaticMovieGrid } from "./MovieGrid";

/**
 * What is showing today in one city (plan §9.3): used by `/` (Lahore) and `/[city]`.
 * Server-rendered from the API (ISR); the filters run in the browser on the same payload.
 * The page's date is "today in PKT" at render time; ISR refreshes it every 5 minutes.
 */
export const SHOWTIMES_REVALIDATE = 300;

export async function CityView({ city, heading }: { city: City; heading: string }) {
  const [movies, cinemas] = await Promise.all([
    serverGetOrNull<MovieListItem[]>(`movies?city=${city.slug}`, SHOWTIMES_REVALIDATE),
    serverGetOrNull<Cinema[]>(`cinemas?city=${city.slug}`, 3600),
  ]);
  const list = movies?.data ?? null;
  const cinemaCount = cinemas?.data.length ?? 0;
  const asOf = cinemas?.meta.dataAsOf;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold sm:text-3xl">{heading}</h1>
        <p className="text-sm text-muted">
          {cinemaCount > 0
            ? `Today at ${cinemaCount} ${cinemaCount === 1 ? "cinema" : "cinemas"} in ${city.name}`
            : `Cinemas in ${city.name}`}
          {asOf ? ` · ${asOfLabel(asOf)}` : ""}
        </p>
      </header>

      <CityPanel pageCity={city.slug} />

      {list === null ? (
        <p role="status">Showtimes are not available right now. Please try again shortly.</p>
      ) : list.length === 0 ? (
        <p role="status">
          No showtimes found for today in {city.name}. Cinemas in this city may not be covered yet.
        </p>
      ) : (
        <Suspense fallback={<StaticMovieGrid movies={list} />}>
          <MovieGrid movies={list} />
        </Suspense>
      )}
    </main>
  );
}

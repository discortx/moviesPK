"use client";

import Link from "next/link";
import { sortByDistance } from "../features/location/distance";
import { useLocation } from "../features/location/useLocation";
import { areaLabel } from "../lib/area";
import { CITIES, cityNameOf } from "../lib/cities";
import { directionsUrl } from "../lib/maps";
import type { Cinema, MovieListItem } from "../lib/types";
import { DistanceLabel } from "./DistanceLabel";
import { PIN } from "./LocationBar";
import { StaleNote } from "./StaleNote";

/**
 * The page's cinemas (design.md §E.1, §E.2, §F.14), where the nav's Cinemas tab points
 * (`#cinemas`). Each card: name, distance when known, area, how many movies it shows on the
 * chosen day (from the list's `cinemaIds`), a stale note when needed, and two actions: View
 * cinema and Directions. A–Z, or nearest first once the visitor has shared their location
 * (from the nav or Near me; this section never asks). On "All cities" (`cityName` null) the
 * cinemas are grouped by city, in that order within each group.
 */

export function CityCinemas({
  className = "",
  cinemas,
  movies,
  cityName,
  when,
  renderedAt,
}: {
  /** Extra classes for the section (spacing). */
  className?: string;
  cinemas: readonly Cinema[];
  /** The chosen day's list, or null while it loads or when it failed. */
  movies: readonly MovieListItem[] | null;
  /** The city's name, or null for all cities. */
  cityName: string | null;
  /** "today", "tomorrow" or "on Sat 12". */
  when: string;
  /** The server's clock at render, so stale notes are in the page HTML. */
  renderedAt?: number;
}) {
  const loc = useLocation();
  // Nearest first only when the visitor has already shared their location (design.md §E.2);
  // this section never asks for it. A picked city's centre says nothing about who is nearer.
  const point = loc.source === "gps" ? loc.point : null;
  const counts = new Map<string, number>();
  for (const m of movies ?? [])
    for (const id of m.cinemaIds) counts.set(id, (counts.get(id) ?? 0) + 1);

  const sorted = point
    ? sortByDistance(cinemas, point)
    : [...cinemas].sort((a, b) => a.name.localeCompare(b.name));

  const playing = movies ? cinemas.filter((c) => (counts.get(c.id) ?? 0) > 0).length : null;
  const summary =
    cinemas.length === 0
      ? null
      : `${cinemas.length} ${cinemas.length === 1 ? "cinema" : "cinemas"}` +
        (playing === null ? "" : `, ${playing} with shows ${when}`) +
        (point ? ". Nearest first" : "");

  return (
    <section
      id="cinemas"
      aria-labelledby="cinemas-heading"
      className={`flex flex-col gap-5 ${className}`}
    >
      <div className="section-head">
        <div>
          {/* The page already names its city (design.md §0.3): "Cinemas", not "Cinemas in …". */}
          <h2 id="cinemas-heading">Cinemas</h2>
          {summary ? <p>{summary}</p> : null}
        </div>
      </div>
      {cinemas.length === 0 ? (
        <p>No cinemas are listed here yet.</p>
      ) : (
        groupsOf(sorted, cityName === null).map((g) => (
          <div key={g.slug} className="flex flex-col gap-3">
            {g.name ? <h3 className="text-lg font-semibold">{g.name}</h3> : null}
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.cinemas.map((c) => {
                const n = counts.get(c.id) ?? 0;
                const km =
                  "distanceKm" in c && typeof c.distanceKm === "number" ? c.distanceKm : null;
                const Name = g.name ? "h4" : "h3";
                return (
                  <li key={c.id} className="cinema-card">
                    <div className="flex items-start justify-between gap-3">
                      <Name className="text-lg leading-snug font-bold tracking-tight">
                        {c.name}
                      </Name>
                    </div>
                    {km !== null ? <DistanceLabel km={km} /> : null}
                    <p className="flex gap-1.5 text-sm text-muted">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="mt-0.5 shrink-0"
                      >
                        <path d={PIN} />
                      </svg>
                      {areaLabel(c.address, cityNameOf(c.city) ?? cityName ?? "")}
                    </p>
                    {movies ? (
                      <p className="text-sm">
                        {n === 0
                          ? `No shows listed ${when}`
                          : `Showing ${n === 1 ? "1 movie" : `${n} movies`} ${when}`}
                      </p>
                    ) : null}
                    <StaleNote lastScrapedAt={c.lastScrapedAt} renderedAt={renderedAt} />
                    <p className="cinema-actions">
                      <Link href={`/cinemas/${c.id}`} className="btn btn-secondary">
                        View cinema<span className="sr-only">: {c.name}</span>
                      </Link>
                      <a
                        href={directionsUrl(c.location)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-ghost"
                      >
                        Directions
                        <span className="sr-only">
                          {" "}
                          to {c.name} (OpenStreetMap, opens in new tab)
                        </span>
                      </a>
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

/**
 * The cinemas in one list (`byCity` false), or one group per city in the bundled order
 * (Lahore, Karachi, ...), each named.
 */
function groupsOf<T extends Cinema>(
  cinemas: readonly T[],
  byCity: boolean,
): { slug: string; name: string | null; cinemas: T[] }[] {
  if (!byCity) return [{ slug: "all", name: null, cinemas: [...cinemas] }];
  return CITIES.map((city) => ({
    slug: city.slug,
    name: city.name,
    cinemas: cinemas.filter((c) => c.city === city.slug),
  })).filter((g) => g.cinemas.length > 0);
}

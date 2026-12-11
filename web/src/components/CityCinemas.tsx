"use client";

import Link from "next/link";
import { useState } from "react";
import { formatDistance, sortByDistance } from "../features/location/distance";
import { useLocation } from "../features/location/useLocation";
import { areaLabel } from "../lib/area";
import { CITIES, cityNameOf } from "../lib/cities";
import { directionsUrl } from "../lib/maps";
import type { Cinema, MovieListItem } from "../lib/types";
import { PIN } from "./LocationBar";
import { StaleNote } from "./StaleNote";

/**
 * The city's cinemas (ui.md §3.8, figma-redesign-plan.md PR 3), where the nav's Cinemas tab
 * points (`#cinemas`). Each card: name, distance when sorted by it, area, how many movies it
 * shows on the chosen day (from the list's `cinemaIds`), a stale note when needed, and two
 * actions: View cinema and Directions. "Sort by distance" asks for the location only when
 * tapped. On "All cities" (`cityName` null) the cinemas are grouped by city, A–Z within each,
 * until they are sorted by distance.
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
  const [byDistance, setByDistance] = useState(false);
  const counts = new Map<string, number>();
  for (const m of movies ?? [])
    for (const id of m.cinemaIds) counts.set(id, (counts.get(id) ?? 0) + 1);

  const sorted =
    byDistance && loc.point
      ? sortByDistance(cinemas, loc.point)
      : [...cinemas].sort((a, b) => a.name.localeCompare(b.name));
  const locating = byDistance && loc.status === "locating";
  const failed =
    byDistance &&
    (loc.status === "denied" || loc.status === "timeout" || loc.status === "unavailable");

  const playing = movies ? cinemas.filter((c) => (counts.get(c.id) ?? 0) > 0).length : null;
  const summary =
    cinemas.length === 0
      ? null
      : `${cinemas.length} ${cinemas.length === 1 ? "cinema" : "cinemas"}` +
        (playing === null ? "" : `, ${playing} with shows ${when}`);

  return (
    <section
      id="cinemas"
      aria-labelledby="cinemas-heading"
      className={`flex flex-col gap-5 ${className}`}
    >
      <div className="section-head">
        <div>
          <h2 id="cinemas-heading">{cityName ? `Cinemas in ${cityName}` : "All cinemas"}</h2>
          {summary ? <p>{summary}</p> : null}
        </div>
        {cinemas.length > 1 ? (
          <button
            type="button"
            aria-pressed={byDistance && loc.point !== null}
            onClick={() => {
              setByDistance(true);
              if (!loc.point) loc.requestLocation();
            }}
            className="btn btn-ghost"
          >
            Sort by distance
          </button>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className="text-sm text-muted empty:hidden">
        {locating
          ? "Finding your location…"
          : failed
            ? "Your location is not available, so cinemas stay in A–Z order."
            : ""}
      </p>
      {cinemas.length === 0 ? (
        <p>No cinemas are listed{cityName ? ` in ${cityName}` : ""} yet.</p>
      ) : (
        groupsOf(sorted, cityName === null && !(byDistance && loc.point)).map((g) => (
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
                      {km !== null ? (
                        <span className="cinema-distance">{formatDistance(km)} away</span>
                      ) : null}
                    </div>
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

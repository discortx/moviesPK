"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo } from "react";
import { CityPicker } from "../features/location/CityPicker";
import { DISTANCE_LABEL, formatDistance, sortByDistance } from "../features/location/distance";
import { useLocation } from "../features/location/useLocation";
import { browserGet } from "../lib/api";
import { bookingSiteName } from "../lib/booking";
import { pktDate } from "../lib/time";
import type { Cinema } from "../lib/types";
import { BookingNote } from "./BookingNote";
import { CinemaProgramme } from "./CinemaProgramme";
import type { CinemaShowtimesPayload } from "./CinemaShowtimes";
import { SeatLine } from "./SeatLine";
import { StaleNote } from "./StaleNote";

/**
 * `/near-me` (plan §9.3, P3-08): the nearest cinemas and their showtimes today. Distances
 * are computed here from the cinema list; the requests are the cinema list and each
 * cinema's showtimes, never the user's coordinates. At most 18 posters at w185 on the page
 * (§11.3.4), shared across the cinemas in order.
 */
export const NEAREST = 5;
export const NEAR_ME_POSTERS = 18;

/** Posters each list may show: the budget is used in order until it runs out. */
export function allocatePosters(counts: readonly number[], budget: number): number[] {
  let left = budget;
  return counts.map((n) => {
    const take = Math.max(0, Math.min(left, n));
    left -= take;
    return take;
  });
}

export function NearMe() {
  const { point, source, city, restored } = useLocation();
  const today = pktDate();

  const cinemasQuery = useQuery({
    queryKey: ["cinemas"],
    queryFn: () => browserGet<Cinema[]>("cinemas"),
    enabled: point !== null,
    staleTime: 60 * 60 * 1000,
  });

  const nearest = useMemo(
    () =>
      point && cinemasQuery.data
        ? sortByDistance(cinemasQuery.data.data, point).slice(0, NEAREST)
        : [],
    [point, cinemasQuery.data],
  );

  const programmes = useQueries({
    queries: nearest.map((c) => ({
      queryKey: ["cinema-showtimes", c.id, today],
      queryFn: () => browserGet<CinemaShowtimesPayload>(`cinemas/${c.id}/showtimes?date=${today}`),
    })),
  });

  if (!restored) return <p role="status">Loading…</p>;

  if (point === null) {
    return (
      <div className="flex flex-col gap-4">
        <p>
          Share your location to see the cinemas nearest to you. It stays on this device: the
          distance is worked out in your browser and never sent anywhere.
        </p>
        <CityPicker />
      </div>
    );
  }

  const allocation = allocatePosters(
    programmes.map((q) => q.data?.data.movies.length ?? 0),
    NEAR_ME_POSTERS,
  );
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted">
          {source === "gps"
            ? `Distances from your location (${DISTANCE_LABEL}).`
            : `Distances from the centre of ${city.name} (${DISTANCE_LABEL}). Use your location for distances from where you are.`}
        </p>
        <CityPicker />
      </div>

      {cinemasQuery.isPending ? (
        <p role="status">Finding cinemas…</p>
      ) : cinemasQuery.isError ? (
        <p role="status">
          Cinemas could not be loaded.{" "}
          <button type="button" className="underline" onClick={() => void cinemasQuery.refetch()}>
            Try again
          </button>
        </p>
      ) : (
        <>
          <BookingNote />
          <ol className="flex flex-col gap-6">
            {nearest.map((cinema, i) => {
              const q = programmes[i];
              const movies = q?.data?.data.movies ?? [];
              const posters = allocation[i] ?? 0;
              return (
                <li
                  key={cinema.id}
                  className="flex flex-col gap-3 rounded-md border border-border p-4"
                >
                  <div className="flex flex-col gap-1">
                    <h2 className="text-lg font-semibold">
                      <Link href={`/cinemas/${cinema.id}`}>{cinema.name}</Link>
                    </h2>
                    <p className="text-sm text-muted">
                      {formatDistance(cinema.distanceKm)} · {cinema.address}
                    </p>
                    {q?.isSuccess ? (
                      <SeatLine
                        seatsEnabled={cinema.seatsEnabled}
                        showtimes={movies.flatMap((m) => m.showtimes)}
                      />
                    ) : null}
                    <StaleNote lastScrapedAt={cinema.lastScrapedAt} />
                  </div>
                  {q?.isPending ? (
                    <p role="status">Loading showtimes…</p>
                  ) : q?.isError ? (
                    <p role="status">Showtimes could not be loaded.</p>
                  ) : movies.length === 0 ? (
                    <p>No more showtimes today.</p>
                  ) : (
                    <CinemaProgramme
                      groups={movies}
                      posterSet="small"
                      posters={posters}
                      bookOn={bookingSiteName(cinema)}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}

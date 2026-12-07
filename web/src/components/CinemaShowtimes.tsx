"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { browserGet } from "../lib/api";
import { bookingSiteName } from "../lib/booking";
import { pktDate } from "../lib/time";
import type { Cinema, Envelope } from "../lib/types";
import { BookingNote } from "./BookingNote";
import { CinemaProgramme, type MovieShows } from "./CinemaProgramme";
import { DateTabs, dayPhrase, validDate } from "./DateTabs";
import { SeatLine } from "./SeatLine";
import { ShowtimesSkeleton } from "./Skeleton";

/**
 * A cinema's showtimes with the date switcher (plan P3-08). Today's programme comes from the
 * server render (ISR, in the HTML); other dates load in the browser from the same-origin API.
 * At most 12 posters, at w185 (§11.3.4; ui.md §4.4). One seat line for the whole programme and the booking reminder
 * sit above the movies (ui.md §4.2, §4.4).
 */
export const CINEMA_POSTERS = 12;

export interface CinemaShowtimesPayload {
  cinema: Cinema;
  date: string;
  movies: MovieShows[];
}

export function CinemaShowtimes({
  cinema,
  today,
}: {
  cinema: Pick<Cinema, "id" | "chain" | "name" | "seatsEnabled">;
  today: Envelope<CinemaShowtimesPayload> | null;
}) {
  const cinemaId = cinema.id;
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const todayDate = pktDate();
  const date = validDate(params.get("date"), todayDate);
  const isServerDay = today !== null && today.data.date === date;

  const query = useQuery({
    queryKey: ["cinema-showtimes", cinemaId, date],
    queryFn: () => browserGet<CinemaShowtimesPayload>(`cinemas/${cinemaId}/showtimes?date=${date}`),
    initialData: isServerDay ? today : undefined,
    // Fresh for the API's 5-minute edge cache, so the server-rendered day is not refetched
    // on mount, whatever the app-wide defaults are.
    staleTime: 5 * 60 * 1000,
  });

  const setDate = (d: string | null) => {
    router.replace(d === null ? pathname : `${pathname}?date=${d}`, { scroll: false });
  };

  const movies = query.data?.data.movies ?? [];
  return (
    <section aria-labelledby="programme" className="flex flex-col gap-5">
      <h2 id="programme" className="text-2xl font-semibold">
        Showtimes
      </h2>
      {/* Sticky under the nav on a phone, so the day stays in reach down a long programme. */}
      <div className="sticky top-12 z-10 -mx-4 bg-background px-4 pt-2 sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:pt-0">
        <DateTabs value={date} today={todayDate} onChange={setDate} midnightNote />
      </div>
      {query.isPending ? (
        <ShowtimesSkeleton />
      ) : query.isError ? (
        <p role="status">
          Couldn&apos;t load showtimes.{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            Try again
          </button>
        </p>
      ) : movies.length === 0 ? (
        <p role="status">
          No shows {dayPhrase(date, todayDate)} yet. Times are usually published a few days ahead.
          Try another day.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <SeatLine
              seatsEnabled={cinema.seatsEnabled}
              showtimes={movies.flatMap((m) => m.showtimes)}
            />
            <BookingNote />
          </div>
          <CinemaProgramme
            groups={movies}
            posterSet="small"
            posters={CINEMA_POSTERS}
            bookOn={bookingSiteName(cinema)}
          />
        </>
      )}
    </section>
  );
}

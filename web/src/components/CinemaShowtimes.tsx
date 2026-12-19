"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { browserGet } from "../lib/api";
import { pktDate } from "../lib/time";
import type { Cinema, Envelope } from "../lib/types";
import { AccessNotice } from "./AccessNote";
import { BookingNote } from "./BookingNote";
import { CinemaProgramme, type MovieShows } from "./CinemaProgramme";
import { DateTabs, dayPhrase, validDate } from "./DateTabs";
import { SeatLine } from "./SeatLine";
import { ShowtimesSkeleton } from "./Skeleton";

/**
 * A cinema's showtimes with the date switcher (plan P3-08). Today's programme comes from the
 * server render (ISR, in the HTML); other dates load in the browser from the same-origin API.
 * At most 12 posters, w185 or w342 for the cards' large posters (§11.3.4; ui.md §4.4). One seat line for the whole programme and the booking reminder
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
  cinema: Pick<Cinema, "id" | "chain" | "name" | "seatsEnabled" | "accessNote">;
  today: Envelope<CinemaShowtimesPayload> | null;
}) {
  const cinemaId = cinema.id;
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const todayDate = pktDate();
  // The server may send tomorrow's programme when today has no shows left; with no day in
  // the URL, that is the day shown.
  const serverDay = today?.data.date;
  const defaultDay = serverDay !== undefined && serverDay > todayDate ? serverDay : todayDate;
  const picked = params.get("date");
  const date = picked === null ? defaultDay : validDate(picked, todayDate);
  const rolled = picked === null && date !== todayDate;
  const isServerDay = today !== null && today.data.date === date;

  const query = useQuery({
    queryKey: ["cinema-showtimes", cinemaId, date],
    queryFn: () => browserGet<CinemaShowtimesPayload>(`cinemas/${cinemaId}/showtimes?date=${date}`),
    initialData: isServerDay ? today : undefined,
    // Fresh for the API's 5-minute edge cache, so the server-rendered day is not refetched
    // on mount, whatever the app-wide defaults are.
    staleTime: 5 * 60 * 1000,
  });

  const setDate = (chosen: string | null) => {
    const d = (chosen ?? todayDate) === defaultDay ? null : (chosen ?? todayDate);
    router.replace(d === null ? pathname : `${pathname}?date=${d}`, { scroll: false });
  };

  const movies = query.data?.data.movies ?? [];
  return (
    <section aria-labelledby="programme" className="flex flex-col gap-5">
      <div className="section-head">
        <div>
          <h2 id="programme">Showtimes</h2>
        </div>
      </div>
      {cinema.accessNote ? <AccessNotice note={cinema.accessNote} /> : null}
      {/* Sticky under the nav on a phone, so the day stays in reach down a long programme. */}
      <div className="sticky top-(--nav-clear) z-10 -mx-(--page-x) bg-background px-(--page-x) pt-2 sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:pt-0">
        <DateTabs value={date} today={todayDate} onChange={setDate} />
        {rolled ? (
          <p className="pt-2 text-sm font-medium">No more shows today. Showing tomorrow&apos;s.</p>
        ) : null}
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
          <div className="flex flex-col gap-2">
            <SeatLine
              seatsEnabled={cinema.seatsEnabled}
              showtimes={movies.flatMap((m) => m.showtimes)}
            />
            {/* The booking reminder speaks of booking: not for a cinema the public can't enter. */}
            {cinema.accessNote ? null : <BookingNote />}
          </div>
          <CinemaProgramme
            groups={movies}
            posterSet="list"
            posters={CINEMA_POSTERS}
            cinemaName={cinema.name}
          />
        </>
      )}
    </section>
  );
}

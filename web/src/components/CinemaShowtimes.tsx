"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { browserGet } from "../lib/api";
import { bookingSiteName } from "../lib/booking";
import { pktDate } from "../lib/time";
import type { Cinema, Envelope } from "../lib/types";
import { BookingNote } from "./BookingNote";
import { CinemaProgramme, type MovieShows } from "./CinemaProgramme";
import { DateTabs, validDate } from "./DateTabs";
import { SeatLine } from "./SeatLine";

/**
 * A cinema's showtimes with the date switcher (plan P3-08). Today's programme comes from the
 * server render (ISR, in the HTML); other dates load in the browser from the same-origin API.
 * At most 12 posters (§11.3.4). One seat line for the whole programme and the booking reminder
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
  const date = validDate(params.get("date"), pktDate());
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
    <section aria-labelledby="programme" className="flex flex-col gap-4">
      <h2 id="programme" className="text-xl font-semibold">
        Showtimes
      </h2>
      <DateTabs value={date} onChange={setDate} />
      {query.isPending ? (
        <p role="status">Loading showtimes…</p>
      ) : query.isError ? (
        <p role="status">
          Showtimes could not be loaded.{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            Try again
          </button>
        </p>
      ) : movies.length === 0 ? (
        <p role="status">No showtimes listed for this day.</p>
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
            posterSet="list"
            posters={CINEMA_POSTERS}
            bookOn={bookingSiteName(cinema)}
          />
        </>
      )}
    </section>
  );
}

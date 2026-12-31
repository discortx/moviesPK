"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill } from "../messages/format";
import { useQuery } from "@tanstack/react-query";
import { useUrlQuery } from "../features/url/useUrlQuery";
import { useScheduleClock } from "../features/time/useScheduleClock";
import { usePktToday } from "../features/time/usePktToday";
import { remaining } from "../lib/schedule";
import { usePathname, useRouter } from "../features/locale/navigation";
import { browserGet } from "../lib/api";
import { nowMs, pktDate } from "../lib/time";
import type { Cinema, Envelope } from "../lib/types";
import { BookingNote } from "./BookingNote";
import { CinemaProgramme, type MovieShows } from "./CinemaProgramme";
import { DateTabs, dayPhrase, linkDay, validDate } from "./DateTabs";
import { SeatLine } from "./SeatLine";
import { ShowtimesSkeleton } from "./Skeleton";

/**
 * A cinema's showtimes with the date switcher (plan P3-08). Today's programme comes from the
 * server render (ISR, in the HTML); other dates load in the browser from the same-origin API.
 * Every movie has a poster, w185 or w342, loaded lazily (§11.3.4). One seat line for the whole
 * programme and the booking reminder sit above the movies (ui.md §4.2, §4.4).
 */
export interface CinemaShowtimesPayload {
  cinema: Cinema;
  date: string;
  movies: MovieShows[];
}

export function CinemaShowtimes({
  cinema,
  today,
  renderedAt,
}: {
  renderedAt?: number;
  cinema: Pick<Cinema, "id" | "chain" | "name" | "city" | "seatsEnabled">;
  today: Envelope<CinemaShowtimesPayload> | null;
}) {
  const cinemaId = cinema.id;
  const { query: search, reader } = useUrlQuery();
  const params = new URLSearchParams(search);
  const msg = useMessages();
  const router = useRouter();
  const pathname = usePathname();
  const todayDate = usePktToday(pktDate(new Date(renderedAt ?? nowMs())));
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

  const raw = query.data?.data.movies ?? [];
  const now = useScheduleClock(
    renderedAt ?? nowMs(),
    raw.flatMap((g) => g.showtimes.map((s) => s.startsAt)),
  );
  const movies = remaining(raw, now ?? nowMs());
  // A movie opens on this cinema's city and the day on show, not the visitor's saved city and
  // today. The server's HTML keeps clean links; they gain both once the browser's clock ticks.
  const inBrowser = now !== renderedAt;
  return (
    <section aria-labelledby="programme" className="flex flex-col gap-5">
      {reader}
      <div className="section-head">
        <div>
          <h2 id="programme">{msg.showtimes}</h2>
        </div>
      </div>
      {/* Sticky under the nav on a phone, so the day stays in reach down a long programme. */}
      <div className="sticky top-(--nav-float) z-10 -mx-(--page-x) bg-background px-(--page-x) pt-2 sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:pt-0">
        <DateTabs value={date} today={todayDate} onChange={setDate} />
        {rolled ? <p className="pt-2 text-sm font-medium">{msg.cinema.rolled}</p> : null}
      </div>
      {query.isPending && !today && picked === null ? (
        <p role="status">{msg.loadFailed}</p>
      ) : query.isPending ? (
        <ShowtimesSkeleton />
      ) : query.isError ? (
        <p role="status">
          {msg.loadFailed}{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            {msg.tryAgain}
          </button>
        </p>
      ) : movies.length === 0 ? (
        <p role="status">{fill(msg.cinema.none, { when: dayPhrase(date, todayDate, msg) })}</p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <SeatLine
              seatsEnabled={cinema.seatsEnabled}
              showtimes={movies.flatMap((m) => m.showtimes)}
            />
            <BookingNote />
          </div>
          <CinemaProgramme
            groups={movies}
            posterSet="list"
            cinemaName={cinema.name}
            linkCity={inBrowser ? cinema.city : null}
            linkDate={inBrowser ? linkDay(date, todayDate, picked) : null}
          />
        </>
      )}
    </section>
  );
}

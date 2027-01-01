"use client";

import { useQuery } from "@tanstack/react-query";
import { useMessages } from "../features/locale/LocaleProvider";
import { fill, plural, rich } from "../messages/format";
import { Link } from "./LocaleLink";
import { useId, useRef, type ReactNode } from "react";
import { featuredPicks, type NextShow } from "../features/movies/hero";
import { nowShowing, themeRows, topCinemas } from "../features/movies/rows";
import { homeSoon } from "../features/soon/soon";
import { usePktToday } from "../features/time/usePktToday";
import type { FilmTimes } from "../features/movies/cinemaTimes";
import { browserGet } from "../lib/api";
import { cityAnd, moviePageQuery } from "../lib/cities";
import { areaLabel } from "../lib/area";
import { addDays, formatPktDay } from "../lib/time";
import type { Cinema, ComingSoonMovie, MovieListItem } from "../lib/types";
import { CinemaTimes } from "./CinemaTimes";
import { Hero } from "./Hero";
import { LocationBar } from "./LocationBar";
import { SeeAll } from "./SeeAll";
import { SoonCard } from "./SoonCard";
import { CinemaTagline, Tagline } from "./Tagline";
import { MovieCard } from "./MovieCard";
import { MovieRow } from "./MovieRow";
import { Ticket } from "./Ticket";
import { useReveal } from "./useReveal";

interface Props {
  /** The city, or null for all cities. */
  citySlug: string | null;
  /** The city's name in the page's language, or "All cities". */
  cityName: string;
  /** The PKT date the server's list is for (tomorrow once today has no shows left). */
  serverDate: string;
  /** The PKT date when the server rendered. */
  serverToday: string;
  /** The server's list for `serverDate`; null when the API could not be reached. */
  movies: readonly MovieListItem[] | null;
  /** The scope's cinemas; null when they could not be loaded. */
  cinemas: readonly Cinema[] | null;
  /** The hero movies' coming shows on `serverDate`, by movie id. */
  shows: Readonly<Record<string, readonly NextShow[]>>;
  /** The announced movies, on the home page; none on a city's. */
  soon?: readonly ComingSoonMovie[];
  /** The server's clock when it rendered the page. */
  renderedAt: number;
  /** A city's coming shows on `serverDate` by cinema id; null where the page has tickets only. */
  times?: Readonly<Record<string, readonly FilmTimes[]>> | null;
  /** The page's h1, at the start of "Now showing". */
  heading: string;
  /** The newest scrape among the scope's cinemas. */
  asOf?: string;
  /** The out-of-date bar (server-rendered), or nothing. */
  notice?: ReactNode;
}

/**
 * The home and city pages (design.md M19; owner, 2026-12-17): the hero, a headline, "Now
 * showing" (the page's h1) as two lines of posters, the themed rows (In Urdu and Punjabi, Horror
 * nights, Action; each slides sideways, and is left out on a day with none of its movies or with
 * none that "Now showing" lacks), on the home page the next announced movies (M34), then a second headline and a few cinemas: with their next times
 * in a city that has several (CinemaTimes, M32), else as tickets. Each row's heading ends with a button to the full
 * list (M22). The day, genres and filters are on
 * `/movies`; these pages always show today, or tomorrow once today has no shows left.
 *
 * The server render (ISR, every 5 min) carries the day's list. Just after midnight it can
 * still be yesterday's: the browser re-reads the PKT date every minute and, on the next day,
 * loads that day's list (only the next day, so a device with a wrong clock keeps the server's).
 */
export function HomeRows({
  citySlug,
  cityName,
  serverDate,
  serverToday,
  movies,
  cinemas,
  shows,
  soon = [],
  renderedAt,
  times = null,
  heading,
  asOf,
  notice,
}: Props) {
  const msg = useMessages();
  const clientToday = usePktToday(serverToday);
  const today = clientToday === addDays(serverToday, 1) ? clientToday : serverToday;
  const day = serverDate > today ? serverDate : today;
  const fromServer = day === serverDate;
  const dayQuery = useQuery({
    queryKey: ["city-movies", citySlug, day],
    queryFn: () => browserGet<MovieListItem[]>(`movies?${cityAnd(citySlug)}date=${day}`),
    enabled: !fromServer,
    staleTime: 5 * 60 * 1000,
  });
  // A new day that cannot be loaded keeps the server's list.
  const list = fromServer ? movies : dayQuery.isSuccess ? dayQuery.data.data : movies;
  const rolled = day !== today;
  const inPlace = citySlug ? fill(msg.place.city, { city: cityName }) : msg.place.any;

  const coming = homeSoon(soon, today);
  const featured = featuredPicks(list ?? []);
  const now = nowShowing(list ?? []);
  const rows = themeRows(list ?? []);
  const cards = topCinemas(cinemas ?? [], list, citySlug === null);
  // The server's times stay, under their own date, until another day's list has arrived.
  const ownDay = fromServer || !dayQuery.isSuccess;
  const withTimes = times !== null && ownDay && cards.length > 0;
  // The counts say "today": not on a copy opened on a later day, unless that day's list is here.
  const counted = ownDay ? clientToday <= serverDate : true;
  const showing = new Set((list ?? []).flatMap((m) => m.cinemaIds));
  const open = (cinemas ?? []).filter((c) => showing.has(c.id));
  const cinemaCount = cinemas?.length ?? 0;
  const movieHref = (m: MovieListItem) => `/movies/${m.slug}${moviePageQuery(citySlug)}`;
  const allMovies = `/movies${moviePageQuery(citySlug)}`;
  const allCinemas = `/cinemas${citySlug ? `?city=${citySlug}` : ""}`;

  const nowGrid = useRef<HTMLUListElement>(null);
  useReveal(nowGrid, ":scope > li");
  const cinemasId = useId();

  return (
    <>
      {featured.length > 0 ? (
        // Another day's movies start the slideshow again.
        <Hero
          key={featured.map((m) => m.id).join()}
          movies={featured}
          shows={fromServer ? shows : undefined}
          citySlug={citySlug}
          day={rolled ? day : null}
          renderedAt={renderedAt}
          priority={fromServer}
        />
      ) : null}
      <Tagline place={citySlug ? cityName : null} />
      <div className="home-rows mx-auto flex w-full max-w-(--container-max) flex-col px-(--page-x)">
        <section aria-label={msg.home.now} className="flex flex-col gap-4">
          <div className="row-head row-head-top">
            <LocationBar
              heading={heading}
              asOf={asOf}
              movieCount={counted ? list?.length : 0}
              cinemaCount={open.length}
              cityCount={citySlug ? null : new Set(open.map((c) => c.city)).size}
              when={rolled ? msg.when.tomorrow : msg.when.today}
              msg={msg}
            />
            {list && list.length > 0 ? (
              <SeeAll href={allMovies} text={msg.home.seeAllMovies} />
            ) : null}
          </div>
          {notice}
          {rolled && list && list.length > 0 ? (
            <p className="m-0 text-sm font-medium">{fill(msg.home.rolled, { place: inPlace })}</p>
          ) : null}
          {list === null ? (
            <p className="m-0">{msg.unavailable}</p>
          ) : list.length === 0 ? (
            <p className="m-0">
              {fill(msg.home.empty, { place: inPlace })}{" "}
              <Link href={`${allMovies}${citySlug ? "&" : "?"}date=${addDays(today, 1)}`}>
                {msg.home.seeTomorrow}
              </Link>
            </p>
          ) : (
            <ul ref={nowGrid} data-grid className="now-grid">
              {now.map((m) => (
                <MovieCard key={m.id} movie={m} day={day} href={movieHref(m)} place="now" />
              ))}
            </ul>
          )}
        </section>

        {rows.map((r) => (
          <MovieRow
            key={r.key}
            title={msg.home.rows[r.key]?.title ?? r.key}
            action={
              <SeeAll
                href={`${allMovies}${citySlug ? "&" : "?"}${r.filter}`}
                text={msg.home.rows[r.key]?.all ?? msg.seeAll}
                short={{ text: msg.seeAll, rest: msg.home.rows[r.key]?.rest ?? "" }}
              />
            }
          >
            {r.movies.map((m) => (
              <MovieCard key={m.id} movie={m} day={day} href={movieHref(m)} place={r.key} />
            ))}
          </MovieRow>
        ))}

        {coming.length > 0 ? (
          <MovieRow
            title={msg.soon.title}
            action={
              <SeeAll
                href="/coming-soon"
                text={msg.seeAll}
                short={{ text: msg.seeAll, rest: msg.soon.title }}
              />
            }
          >
            {coming.map((m) => (
              <SoonCard
                key={m.id}
                movie={m}
                today={today}
                flag={formatPktDay(m.date, msg)}
                place="soon"
              />
            ))}
          </MovieRow>
        ) : null}

        {cinemaCount > 0 ? (
          <>
            <CinemaTagline />
            <section aria-labelledby={cinemasId} className="flex flex-col gap-4">
              <div className="row-head">
                <h2 id={cinemasId} className="row-title">
                  {withTimes
                    ? rich(msg.home.cinemasOn, {
                        day: (
                          <span className="whitespace-nowrap">{formatPktDay(serverDate, msg)}</span>
                        ),
                      })
                    : msg.cinemas}
                </h2>
                <SeeAll href={allCinemas} text={plural(msg.allCinemasCount, cinemaCount)} />
              </div>
              {withTimes ? (
                <CinemaTimes
                  cinemas={cards}
                  times={times}
                  date={serverDate}
                  renderedAt={renderedAt}
                />
              ) : cards.length > 0 ? (
                <ul className="directory-list home-tickets">
                  {cards.map(({ cinema, count }) => {
                    const city = msg.cities[cinema.city] ?? "";
                    return (
                      <li key={cinema.id}>
                        <Ticket
                          id={cinema.id}
                          href={`/cinemas/${cinema.id}`}
                          chain={cinema.chain}
                          heading="h3"
                          name={cinema.name}
                          area={areaLabel(cinema.address, city)}
                          city={citySlug ? null : city}
                          km={null}
                          movies={count}
                          dayLabel={rolled ? msg.when.tomorrow : msg.when.today}
                        />
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </section>
          </>
        ) : null}
      </div>
    </>
  );
}

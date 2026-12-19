"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useId, useRef, type ReactNode } from "react";
import { featuredPick } from "../features/movies/hero";
import { nowShowing, themeRows, topCinemas } from "../features/movies/rows";
import { usePktToday } from "../features/time/usePktToday";
import { browserGet } from "../lib/api";
import { cityAnd, cityNameOf, moviePageQuery } from "../lib/cities";
import { areaLabel } from "../lib/area";
import { chainLogo } from "../lib/chainLogos";
import { addDays } from "../lib/time";
import type { Cinema, MovieListItem } from "../lib/types";
import { CinemaFlight } from "./CinemaFlight";
import { Hero } from "./Hero";
import { MovieCard } from "./MovieCard";
import { MovieRow } from "./MovieRow";
import { useReveal } from "./useReveal";

interface Props {
  /** The city, or null for all cities. */
  citySlug: string | null;
  /** The city's name, or "All cities". */
  cityName: string;
  /** The PKT date the server's list is for (tomorrow once today has no shows left). */
  serverDate: string;
  /** The PKT date when the server rendered. */
  serverToday: string;
  /** The server's list for `serverDate`; null when the API could not be reached. */
  movies: readonly MovieListItem[] | null;
  /** The scope's cinemas; null when they could not be loaded. */
  cinemas: readonly Cinema[] | null;
  /** The page's heading (server-rendered), under the featured movie. */
  header: ReactNode;
}

/**
 * The home and city pages (design.md M19; owner, 2026-12-17): the featured movie, the heading,
 * "Now showing" as two lines of posters and "See all movies", the themed rows (In Urdu and
 * Punjabi, Horror nights, Action; each slides sideways, and is left out on a day with none of
 * its movies), then a few cinema cards and "All N cinemas". The day, genres and filters are on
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
  header,
}: Props) {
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
  const inPlace = citySlug ? `in ${cityName}` : "in any city";

  const featured = featuredPick(list ?? []);
  const now = nowShowing(list ?? []);
  const rows = themeRows(list ?? []);
  const cards = topCinemas(cinemas ?? [], list);
  const cinemaCount = cinemas?.length ?? 0;
  const movieHref = (m: MovieListItem) => `/movies/${m.slug}${moviePageQuery(citySlug)}`;
  const allMovies = `/movies${moviePageQuery(citySlug)}`;
  const allCinemas = `/cinemas${citySlug ? `?city=${citySlug}` : ""}`;

  const nowGrid = useRef<HTMLUListElement>(null);
  useReveal(nowGrid, ":scope > li");
  const nowId = useId();
  const cinemasId = useId();

  return (
    <>
      {/* The first screen (design.md M5): the featured movie's card fills one screen; the
          heading starts just below the fold. */}
      <div className={featured ? "city-first" : undefined}>
        {featured ? (
          <Hero
            movie={featured}
            citySlug={citySlug}
            day={rolled ? day : null}
            priority={fromServer}
          />
        ) : null}
        <div className="city-body mx-auto flex w-full max-w-(--container-max) flex-col gap-6 px-(--page-x) sm:gap-8">
          {header}
        </div>
      </div>
      <div className="city-body city-rest mx-auto flex w-full max-w-(--container-max) flex-col gap-10 px-(--page-x) sm:gap-12">
        <section aria-labelledby={nowId} className="flex flex-col gap-4">
          <h2 id={nowId} className="sr-only">
            Now showing
          </h2>
          {rolled && list && list.length > 0 ? (
            <p className="m-0 text-sm font-medium">
              No more shows today {inPlace}, so these are tomorrow&apos;s.
            </p>
          ) : null}
          {list === null ? (
            <p className="m-0">Showtimes are not available right now. Please try again shortly.</p>
          ) : list.length === 0 ? (
            <p className="m-0">
              No more shows today {inPlace}.{" "}
              <Link href={`${allMovies}${citySlug ? "&" : "?"}date=${addDays(today, 1)}`}>
                See tomorrow&apos;s movies
              </Link>
            </p>
          ) : (
            <>
              <ul ref={nowGrid} data-grid className="now-grid">
                {now.map((m) => (
                  <MovieCard key={m.id} movie={m} day={day} href={movieHref(m)} place="now" />
                ))}
              </ul>
              <p className="m-0">
                <Link href={allMovies} className="font-semibold">
                  See all movies
                  <span aria-hidden="true"> →</span>
                </Link>
              </p>
            </>
          )}
        </section>

        {rows.map((r) => (
          <MovieRow key={r.key} title={r.title}>
            {r.movies.map((m) => (
              <MovieCard key={m.id} movie={m} day={day} href={movieHref(m)} place={r.key} />
            ))}
          </MovieRow>
        ))}

        {cinemaCount > 0 ? (
          <section aria-labelledby={cinemasId} className="flex flex-col gap-4">
            <h2 id={cinemasId} className="row-title">
              Cinemas
            </h2>
            {cards.length > 0 ? (
              <ul className="cinema-cards">
                {cards.map(({ cinema, count }) => {
                  const logo = chainLogo(cinema.chain);
                  const city = cityNameOf(cinema.city) ?? "";
                  return (
                    <li key={cinema.id}>
                      <CinemaFlight id={cinema.id} part="body">
                        <Link href={`/cinemas/${cinema.id}`} className="cinema-card">
                          <CinemaFlight id={cinema.id} part="surface">
                            <span className="cinema-card-shape" aria-hidden="true" />
                          </CinemaFlight>
                          <span className="cinema-card-logo" aria-hidden="true">
                            {logo ? (
                              <CinemaFlight id={cinema.id} part="logo">
                                {/* eslint-disable-next-line @next/next/no-img-element -- the site's own small file, like the cinema page's */}
                                <img
                                  src={logo.src}
                                  width={logo.width}
                                  height={logo.height}
                                  alt=""
                                  loading="lazy"
                                  decoding="async"
                                />
                              </CinemaFlight>
                            ) : null}
                          </span>
                          <CinemaFlight id={cinema.id} part="name">
                            <span className="cinema-card-name">{cinema.name}</span>
                          </CinemaFlight>
                          <span className="cinema-card-meta">
                            {areaLabel(cinema.address, city)}
                            {citySlug ? "" : ` · ${city}`}
                          </span>
                          <span className="cinema-card-meta">
                            {count === 1 ? "1 movie" : `${count} movies`}{" "}
                            {rolled ? "tomorrow" : "today"}
                          </span>
                        </Link>
                      </CinemaFlight>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            <p className="m-0">
              <Link href={allCinemas} className="font-semibold">
                All {cinemaCount} {cinemaCount === 1 ? "cinema" : "cinemas"}
                <span aria-hidden="true"> →</span>
              </Link>
            </p>
          </section>
        ) : null}
      </div>
    </>
  );
}

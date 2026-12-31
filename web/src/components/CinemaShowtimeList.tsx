"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill } from "../messages/format";
import { Link } from "./LocaleLink";
import { CinemaFlight } from "./CinemaFlight";
import { useEffect, useRef, useState } from "react";
import { areaLabel } from "../lib/area";
import { chainLogo, logoDrawSize } from "../lib/chainLogos";
import { moviePageQuery } from "../lib/cities";
import type { Cinema, Showtime } from "../lib/types";
import { DistanceLabel } from "./DistanceLabel";
import { SeatLine } from "./SeatLine";
import { ShowtimeGroups } from "./ShowtimeGroups";
import { StaleFlag } from "./StaleNote";

/**
 * A movie's showtimes, one row per cinema (design.md §0.6, M11): the cinema's name (a link to
 * its page) with "(times may be old)" when its data is over 6 hours old, its area and, when the
 * user's location is known, its approximate distance; then its times grouped by variant
 * (`ShowtimeGroups`). No Directions here: it is on the cinema page. After 8 cinemas, "Show all
 * N cinemas" lists the rest and moves focus to the first one it adds.
 */
export interface CinemaShows {
  cinema: Cinema;
  showtimes: Showtime[];
  distanceKm?: number;
}

export const CINEMAS_SHOWN = 8;

function CinemaMark({ cinema }: { cinema: Cinema }) {
  const logo = chainLogo(cinema.chain);
  if (!logo) return null;
  return (
    <CinemaFlight id={cinema.id} part="logo">
      {/* eslint-disable-next-line @next/next/no-img-element -- small local WebP with reserved dimensions */}
      <img src={logo.src} {...logoDrawSize(logo)} alt="" loading="lazy" decoding="async" />
    </CinemaFlight>
  );
}

export function CinemaShowtimeList({
  groups,
  cityName,
  level = 3,
  date = null,
}: {
  groups: readonly CinemaShows[];
  /** The city shown; each cinema's own city is used when it has one. */
  cityName: string;
  /** The cinema headings' level: 4 when the list sits under a city heading. */
  level?: 3 | 4;
  /** The day the cinema links carry; null leaves them clean. */
  date?: string | null;
}) {
  const msg = useMessages();
  const Name = level === 4 ? "h4" : "h3";
  const [all, setAll] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!all || moved.current) return;
    moved.current = true;
    list.current?.querySelector<HTMLAnchorElement>(`li:nth-child(${CINEMAS_SHOWN + 1}) a`)?.focus();
  }, [all]);
  const shown = all ? groups : groups.slice(0, CINEMAS_SHOWN);

  return (
    <div className="flex flex-col gap-3">
      <ul ref={list} className="flex flex-col gap-5">
        {shown.map(({ cinema, showtimes, distanceKm }) => (
          <li key={cinema.id} className="showtime-card">
            <div className="showtime-card-info">
              <CinemaMark cinema={cinema} />
              <Name className="showtime-card-name">
                <CinemaFlight id={cinema.id} part="name">
                  <Link href={`/cinemas/${cinema.id}${moviePageQuery(null, date)}`}>
                    <bdi>{cinema.name}</bdi>
                  </Link>
                </CinemaFlight>
                <StaleFlag lastScrapedAt={cinema.lastScrapedAt} />
              </Name>
              <p className="flex items-center gap-1.5 text-sm text-muted">
                <svg
                  aria-hidden="true"
                  className="shrink-0"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                  <circle cx="12" cy="10" r="2.7" />
                </svg>
                <bdi>{areaLabel(cinema.address, msg.cities[cinema.city] ?? cityName)}</bdi>
              </p>
              {distanceKm !== undefined ? <DistanceLabel km={distanceKm} /> : null}
              <SeatLine seatsEnabled={cinema.seatsEnabled} showtimes={showtimes} />
            </div>
            <ShowtimeGroups
              badges
              shows={showtimes}
              cinemaName={cinema.name}
              listLabel={fill(msg.movie.listAt, { cinema: cinema.name })}
            />
          </li>
        ))}
      </ul>
      {shown.length < groups.length ? (
        <p className="m-0">
          <button type="button" className="btn btn-secondary" onClick={() => setAll(true)}>
            {fill(msg.movie.showAll, { n: groups.length })}
          </button>
        </p>
      ) : null}
    </div>
  );
}

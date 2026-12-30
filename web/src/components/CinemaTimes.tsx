"use client";

import { areaLabel } from "../lib/area";
import { formatPktTime, lateNightOf, pktDate } from "../lib/time";
import type { Cinema } from "../lib/types";
import { shownFilms, type FilmTimes } from "../features/movies/cinemaTimes";
import { useMessages } from "../features/locale/LocaleProvider";
import { useScheduleClock } from "../features/time/useScheduleClock";
import { fill, plural } from "../messages/format";
import { CinemaFlight } from "./CinemaFlight";
import { Link } from "./LocaleLink";
import { variantParts } from "./ShowtimeChip";
import { StaleFlag } from "./StaleNote";

/**
 * A city page's cinemas with their next times (design.md §0.6, M32), in place of the tickets
 * where a city has several cinemas: the times are in the page's HTML, for readers and for search
 * engines, which cannot load `/api/`. Plain text, no chips: booking starts on the cinema's page,
 * and its name is the only link here.
 *
 * Shows that have started drop out by the visitor's clock. The heading over the list names its
 * date, so once that day is over the list stays as the server built it rather than emptying.
 */
export function CinemaTimes({
  cinemas,
  times,
  date,
  renderedAt,
}: {
  cinemas: readonly { cinema: Cinema; count: number }[];
  /** Coming shows by cinema id; a cinema whose shows could not be loaded is absent. */
  times: Readonly<Record<string, readonly FilmTimes[]>>;
  /** The PKT date of the shows. */
  date: string;
  renderedAt: number;
}) {
  const msg = useMessages();
  const clock =
    useScheduleClock(
      renderedAt,
      cinemas.flatMap(({ cinema }) =>
        (times[cinema.id] ?? []).flatMap((f) => f.variants.flatMap((v) => v.starts)),
      ),
    ) ?? renderedAt;
  const now = pktDate(new Date(clock)) > date ? renderedAt : clock;
  return (
    <ul className="directory-list cinema-times">
      {cinemas.map(({ cinema, count }) => {
        const films = times[cinema.id];
        const shown = films ? shownFilms(films, now) : null;
        return (
          <li key={cinema.id}>
            <h3 className="cinema-times-name">
              <CinemaFlight id={cinema.id} part="name">
                <Link href={`/cinemas/${cinema.id}`}>
                  <bdi>{cinema.name}</bdi>
                </Link>
              </CinemaFlight>
            </h3>
            <p className="cinema-times-area">
              <bdi>{areaLabel(cinema.address, msg.cities[cinema.city] ?? "")}</bdi>
              <StaleFlag lastScrapedAt={cinema.lastScrapedAt} renderedAt={renderedAt} />
            </p>
            {shown === null ? (
              <p>{plural(msg.movieCount, count)}</p>
            ) : shown.films.length === 0 ? (
              <p>{msg.home.ended}</p>
            ) : (
              shown.films.map((f) => (
                <div key={f.id} className="cinema-times-film">
                  <p>
                    <bdi className="cinema-times-title">{f.title}</bdi>{" "}
                    <span className="cinema-times-variant">{variantParts(f, msg).join(" · ")}</span>
                  </p>
                  <p className="cinema-times-times">
                    {f.times.map((at, i) => {
                      const night = lateNightOf(at, msg);
                      return (
                        <span key={at}>
                          {i > 0 ? msg.listComma : null}
                          <time dateTime={at}>{formatPktTime(at)}</time>
                          {night ? ` (${fill(msg.chip.night, { day: night })})` : null}
                        </span>
                      );
                    })}
                    {f.more > 0 ? (
                      <span className="cinema-times-more">
                        {msg.listComma}
                        {fill(msg.home.moreTimes, { n: f.more })}
                      </span>
                    ) : null}
                  </p>
                </div>
              ))
            )}
            {shown && shown.more > 0 ? (
              <p className="cinema-times-more">{plural(msg.home.moreMovies, shown.more)}</p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

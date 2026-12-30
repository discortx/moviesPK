import type { Messages } from "../messages/en";
import { fill, plural, rich } from "../messages/format";
import { formatPktTime } from "../lib/time";

/**
 * The heading under the featured movie (design.md §0.6): the page's h1, then one line with how
 * many movies show at how many cinemas on the page's day and, on "All cities", in how many
 * cities, and the newest update among them: "3 movies at 5 cinemas today · Updated 7:08 PM PKT".
 *
 * No action of its own: the city is chosen in the nav's city menu, which lists a saved city
 * there. A saved location is never a silent redirect (plan §9.3): a shared /lahore link or the
 * all-cities home stays what it is.
 */
export function LocationBar({
  heading,
  asOf,
  movieCount = 0,
  cinemaCount = 0,
  cityCount = null,
  when,
  msg,
}: {
  heading: string;
  /** The newest scrape among the listed cinemas. */
  asOf?: string;
  /** How many movies the page's day has, and at how many cinemas; 0 leaves the counts out. */
  movieCount?: number;
  cinemaCount?: number;
  /** In how many cities, on "All cities"; null on a city page. */
  cityCount?: number | null;
  /** The page's day in words, "today". */
  when: string;
  msg: Messages;
}) {
  const movies = plural(msg.movieCount, movieCount);
  const counts =
    movieCount === 0 || cinemaCount === 0
      ? null
      : cityCount && cityCount > 1
        ? fill(msg.home.countsInCities, { movies, cinemas: cinemaCount, cities: cityCount, when })
        : plural(msg.home.counts, cinemaCount, { movies, when });
  return (
    <header className="locbar">
      <h1 className="locbar-title">{heading}</h1>
      {counts || asOf ? (
        <p className="locbar-line">
          {counts}
          {counts && asOf ? " · " : null}
          {asOf
            ? rich(msg.home.updated, { time: <time dateTime={asOf}>{formatPktTime(asOf)}</time> })
            : null}
        </p>
      ) : null}
    </header>
  );
}

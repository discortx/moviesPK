import type { Messages } from "../messages/en";
import { plural, rich } from "../messages/format";
import { formatPktTime } from "../lib/time";

/**
 * The heading under the featured movie (design.md §0.6): the page's h1, then one line with how
 * many cinemas show something on the page's day and, on "All cities", in how many cities, and
 * the newest update among them: "24 cinemas in 9 cities · Updated 7:08 PM PKT". Server-rendered,
 * so the h1 is in the page HTML as it will stay.
 *
 * No action of its own: the city is chosen in the nav's city menu, which lists a saved city
 * there. A saved location is never a silent redirect (plan §9.3): a shared /lahore link or the
 * all-cities home stays what it is.
 */
export function LocationBar({
  heading,
  asOf,
  cinemaCount = 0,
  cityCount = null,
  msg,
}: {
  heading: string;
  /** The newest scrape among the listed cinemas. */
  asOf?: string;
  /** How many cinemas show something on the page's day; 0 leaves the count out. */
  cinemaCount?: number;
  /** In how many cities, on "All cities"; null on a city page. */
  cityCount?: number | null;
  msg: Messages;
}) {
  const cinemas = plural(msg.cinemaCount, cinemaCount);
  const where =
    cinemaCount === 0
      ? null
      : cityCount
        ? plural(msg.home.inCities, cityCount, { cinemas })
        : cinemas;
  return (
    <header className="locbar">
      <h1 className="locbar-title">{heading}</h1>
      {where || asOf ? (
        <p className="locbar-line">
          {where}
          {where && asOf ? " · " : null}
          {asOf
            ? rich(msg.home.updated, { time: <time dateTime={asOf}>{formatPktTime(asOf)}</time> })
            : null}
        </p>
      ) : null}
    </header>
  );
}

"use client";

import Link from "next/link";
import { useLocation } from "../features/location/useLocation";
import { formatPktTime } from "../lib/time";

export const PIN =
  "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z";

/**
 * The location bar under the hero: the page's h1, then one line with how many cinemas are
 * showing and, on "All cities", in how many cities ("At 24 cinemas in 9 cities"), and the
 * newest update among them ("Latest update 7:08 PM PKT"; design.md Δ8, Δ17). Outside the
 * programme's Suspense boundary, so the h1 is in the page HTML as it will stay.
 *
 * The page's city is chosen in one place, the nav's city list (which also has "Use my
 * location"); the bar has no picker of its own. Its one action is a link to the saved city,
 * when there is one and this page is not it.
 */
export function LocationBar({
  heading,
  pageCity,
  asOf,
  cinemaCount = 0,
  cityCount = null,
}: {
  heading: string;
  /** The page's city slug, or null on "All cities". */
  pageCity: string | null;
  /** The newest scrape among the listed cinemas ("Latest update 7:08 PM PKT"). */
  asOf?: string;
  /** How many cinemas show something on the page's day; 0 leaves the count out. */
  cinemaCount?: number;
  /** In how many cities, on "All cities"; null on a city page. */
  cityCount?: number | null;
}) {
  const cinemas = `${cinemaCount} ${cinemaCount === 1 ? "cinema" : "cinemas"}`;
  const cities = cityCount ? ` in ${cityCount} ${cityCount === 1 ? "city" : "cities"}` : "";
  const where = cinemaCount > 0 ? `At ${cinemas}${cities}` : null;
  return (
    <header className="locbar">
      <div className="min-w-0">
        <h1 className="locbar-title">{heading}</h1>
        {where || asOf ? (
          <p className="locbar-line">
            {where}
            {where && asOf ? " · " : null}
            {asOf ? (
              <>
                Latest update <time dateTime={asOf}>{formatPktTime(asOf)}</time> PKT
              </>
            ) : null}
          </p>
        ) : null}
      </div>
      <SavedCityLink pageCity={pageCity} />
    </header>
  );
}

/**
 * A saved location is never a silent redirect (plan §9.3): someone who opened a shared
 * /lahore link, or the all-cities home (`pageCity` null), stays there, with a link to their
 * saved city.
 */
export function SavedCityLink({ pageCity }: { pageCity: string | null }) {
  const { city, source, restored } = useLocation();
  if (!restored || source === null || city === null || city.slug === pageCity) return null;
  return (
    <Link href={`/${city.slug}`} className="btn btn-secondary locbar-action">
      {/* One span: the button's flex gap would part the name from its comma. */}
      <span>
        Show {city.name}
        <span className="text-muted">, your saved city</span>
      </span>
    </Link>
  );
}

"use client";

import Link from "next/link";
import { useLocation } from "../features/location/useLocation";
import { formatPktTime } from "../lib/time";

export const PIN =
  "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z";

/**
 * The location bar under the hero: the page's h1 and when the showtimes were last updated.
 * Outside the programme's Suspense boundary, so the h1 is in the page HTML as it will stay.
 *
 * The page's city is chosen in one place, the nav's city list (which also has "Use my
 * location"); the bar has no picker of its own. Its one action is a link to the saved city,
 * when there is one and this page is not it.
 */
export function LocationBar({
  heading,
  pageCity,
  asOf,
}: {
  heading: string;
  /** The page's city slug, or null on "All cities". */
  pageCity: string | null;
  /** The newest scrape among the listed cinemas ("Updated 7:08 PM PKT"). */
  asOf?: string;
}) {
  return (
    <header className="locbar">
      <span className="locbar-icon" aria-hidden="true">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={PIN} />
        </svg>
      </span>
      <div className="min-w-0">
        <h1 className="locbar-title">{heading}</h1>
        {asOf ? (
          <p className="locbar-line">
            <span>
              Showtimes updated <time dateTime={asOf}>{formatPktTime(asOf)}</time> PKT
            </span>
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

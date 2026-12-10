"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocation } from "../features/location/useLocation";
import { formatPktTime } from "../lib/time";

/**
 * The location bar's buttons (figma-redesign-plan.md, PR 3). "Change city" shows the page's
 * city and opens the nav's city list (the same list as the nav's city button), so the page
 * needs no picker of its own: the nav listens for {@link CHOOSE_CITY_EVENT}. "Use my location"
 * asks the browser (only on the click) and goes to the nearest city's page.
 */
export const CHOOSE_CITY_EVENT = "site:choose-city";

function Icon({ d }: { d: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={d} />
    </svg>
  );
}
export const PIN =
  "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z";
const ARROW = "M3 11l18-8-8 18-2-8-8-2z";

export function ChangeCity({ place }: { place: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(CHOOSE_CITY_EVENT))}
      className="btn btn-secondary"
    >
      <Icon d={PIN} />
      <span>
        <span className="sr-only">Change city, now</span> {place}
      </span>
    </button>
  );
}

/** What "Use my location" is doing, for the line under the bar. */
export function useGeoNote(): string {
  const { status } = useLocation();
  return status === "locating"
    ? "Finding your location…"
    : status === "denied"
      ? "Location is blocked. Pick a city."
      : status === "timeout" || status === "unavailable"
        ? "Location not available. Pick a city."
        : "";
}

export function UseMyLocation() {
  const loc = useLocation();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <button
      type="button"
      onClick={() =>
        loc.requestLocation((slug) => {
          if (pathname !== `/${slug}`) router.push(`/${slug}`);
        })
      }
      className="btn btn-ghost"
    >
      <Icon d={ARROW} />
      <span>Use my location</span>
    </button>
  );
}

/**
 * The location bar under the hero: the page's h1, when the showtimes were last updated, the
 * city button and "Use my location", and what the location request is doing. Outside the
 * programme's Suspense boundary, so the h1 is in the page HTML as it will stay.
 */
export function LocationBar({
  heading,
  place,
  asOf,
}: {
  heading: string;
  /** The city's name, or "All cities". */
  place: string;
  /** The newest scrape among the listed cinemas ("Updated 7:08 PM PKT"). */
  asOf?: string;
}) {
  const geoNote = useGeoNote();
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
      <div className="locbar-actions">
        <ChangeCity place={place} />
        <UseMyLocation />
      </div>
      <p className="locbar-note empty:hidden" aria-live="polite">
        {geoNote}
      </p>
    </header>
  );
}

/**
 * A saved location is never a silent redirect (plan §9.3): someone who opened a shared
 * /lahore link, or the all-cities home (`pageCity` null), stays there, with a link to their
 * saved city.
 */
export function SavedCityNote({ pageCity }: { pageCity: string | null }) {
  const { city, source, restored } = useLocation();
  if (!restored || source === null || city === null || city.slug === pageCity) return null;
  return (
    <p className="text-sm">
      Your saved city is {city.name}.{" "}
      <Link href={`/${city.slug}`} className="font-medium">
        Show {city.name}
      </Link>
    </p>
  );
}

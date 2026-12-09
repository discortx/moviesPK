"use client";

import Link from "next/link";
import { useLocation } from "../features/location/useLocation";

/**
 * "Change city" next to the city heading (ui.md §3.1). It opens the nav's city list (the same
 * list as the city button), so the page needs no picker of its own. The nav listens for
 * {@link CHOOSE_CITY_EVENT}.
 */
export const CHOOSE_CITY_EVENT = "site:choose-city";

export function ChangeCity() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(CHOOSE_CITY_EVENT))}
      className="min-h-11 text-sm font-medium underline decoration-foreground/40 underline-offset-[3px] hover:decoration-foreground"
    >
      Change city
    </button>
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

"use client";

import {
  createContext,
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { City, LatLng } from "../../lib/types";
import { nearestCity } from "./distance";
import {
  clearSaved,
  parseSaved,
  rawSnapshot,
  save,
  subscribe,
  type LocationSource,
} from "./storage";

/**
 * Location state for the whole site (plan §9.3 "Location flow"):
 * 1. a saved location in `localStorage` is used, with a "Forget" option;
 * 2. otherwise the default city is shown with a "Use my location" button;
 * 3. `navigator.geolocation` is called only from {@link LocationValue.requestLocation},
 *    i.e. after a click, never on load;
 * 4. denied, timed out or unavailable → the city picker;
 * 5. coordinates stay in memory and `localStorage`: this module makes no request at all;
 * 6. the data city is the nearest city to the coordinates.
 *
 * The saved location is read with `useSyncExternalStore`: the server render (and the
 * hydrating first client render) see "nothing saved", then the client reads storage, with
 * no hydration mismatch. A choice made in this tab is also kept in memory, so the site
 * works the same when storage throws.
 */

export type LocationStatus =
  | "default" // no location: the default city
  | "locating" // waiting for the browser
  | "ready" // a point is known (gps, picked city or saved)
  | "denied"
  | "timeout"
  | "unavailable";

export interface LocationValue {
  status: LocationStatus;
  /** The user's point (GPS) or the picked city's center; null for the default city. */
  point: LatLng | null;
  /** Where `point` came from; null for the default city. */
  source: LocationSource | null;
  /** The city whose data is shown. */
  city: City;
  /** True once the client has read storage (false during the server render). */
  restored: boolean;
  /** Ask the browser (after a click). `onChosen` gets the data city when it succeeds. */
  requestLocation: (onChosen?: (slug: string) => void) => void;
  pickCity: (slug: string) => void;
  forget: () => void;
  cities: readonly City[];
}

export const LocationContext = createContext<LocationValue | null>(null);

export const DEFAULT_CITY = "lahore";
export const GEO_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 10_000,
  maximumAge: 10 * 60_000,
};

interface Choice {
  point: LatLng;
  source: LocationSource;
  citySlug: string;
}

type Attempt = "idle" | "locating" | "denied" | "timeout" | "unavailable";

const noSubscribe = () => () => undefined;

export function LocationProvider({
  cities,
  defaultCity = DEFAULT_CITY,
  children,
}: {
  cities: readonly City[];
  defaultCity?: string;
  children: ReactNode;
}) {
  const raw = useSyncExternalStore(subscribe, rawSnapshot, () => null);
  const restored = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  // This tab's choice: undefined = none yet (use storage), null = forgotten.
  const [memory, setMemory] = useState<Choice | null | undefined>(undefined);
  const [attempt, setAttempt] = useState<Attempt>("idle");

  const saved = useMemo(() => {
    const s = parseSaved(raw);
    return s && cities.some((c) => c.slug === s.citySlug)
      ? { point: s.point, source: s.source, citySlug: s.citySlug }
      : null;
  }, [raw, cities]);

  const choose = useCallback((choice: Choice) => {
    save({ ...choice, savedAt: new Date().toISOString() }); // may fail: memory still holds it
    setMemory(choice);
    setAttempt("idle");
  }, []);

  const requestLocation = useCallback(
    (onChosen?: (slug: string) => void) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setAttempt("unavailable");
        return;
      }
      setAttempt("locating");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          const citySlug = nearestCity(point, cities)?.slug ?? defaultCity;
          choose({ point, source: "gps", citySlug });
          onChosen?.(citySlug);
        },
        (err) => {
          setAttempt(
            err.code === err.PERMISSION_DENIED
              ? "denied"
              : err.code === err.TIMEOUT
                ? "timeout"
                : "unavailable",
          );
        },
        GEO_OPTIONS,
      );
    },
    [cities, defaultCity, choose],
  );

  const pickCity = useCallback(
    (slug: string) => {
      const city = cities.find((c) => c.slug === slug);
      if (city) choose({ point: city.center, source: "city", citySlug: slug });
    },
    [cities, choose],
  );

  const forget = useCallback(() => {
    clearSaved();
    setMemory(null);
    setAttempt("idle");
  }, []);

  const value = useMemo<LocationValue>(() => {
    const choice = memory === undefined ? saved : memory;
    const city =
      cities.find((c) => c.slug === choice?.citySlug) ??
      cities.find((c) => c.slug === defaultCity) ??
      cities[0];
    if (!city) throw new Error("LocationProvider needs at least one city");
    const status: LocationStatus = attempt !== "idle" ? attempt : choice ? "ready" : "default";
    return {
      status,
      point: choice?.point ?? null,
      source: choice?.source ?? null,
      city,
      restored,
      requestLocation,
      pickCity,
      forget,
      cities,
    };
  }, [memory, saved, attempt, restored, cities, defaultCity, requestLocation, pickCity, forget]);

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

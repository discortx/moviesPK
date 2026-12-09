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
 * 2. otherwise nothing is chosen: the site shows "All cities" (`city` is null), with a
 *    "Use my location" button. Choosing "All cities" again is {@link LocationValue.forget};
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
  | "default" // no location: all cities
  | "locating" // waiting for the browser
  | "ready" // a point is known (gps, picked city or saved)
  | "denied"
  | "timeout"
  | "unavailable";

export interface LocationValue {
  status: LocationStatus;
  /** The user's point (GPS) or the picked city's center; null for all cities. */
  point: LatLng | null;
  /** Where `point` came from; null for all cities. */
  source: LocationSource | null;
  /** The chosen city, or null for "All cities" (nothing chosen, or forgotten). */
  city: City | null;
  /** True once the client has read storage (false during the server render). */
  restored: boolean;
  /** Ask the browser (after a click). `onChosen` gets the data city when it succeeds. */
  requestLocation: (onChosen?: (slug: string) => void) => void;
  pickCity: (slug: string) => void;
  /** Forget the saved location: back to "All cities". */
  forget: () => void;
  cities: readonly City[];
}

export const LocationContext = createContext<LocationValue | null>(null);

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
  children,
}: {
  cities: readonly City[];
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
          const citySlug = nearestCity(point, cities)?.slug;
          if (!citySlug) {
            setAttempt("unavailable");
            return;
          }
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
    [cities, choose],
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
    const city = cities.find((c) => c.slug === choice?.citySlug) ?? null;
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
  }, [memory, saved, attempt, restored, cities, requestLocation, pickCity, forget]);

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

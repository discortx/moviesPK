"use client";

import { useId } from "react";
import { ALL_CITIES } from "../../lib/cities";
import { useLocation } from "./useLocation";

/**
 * City choice and the location button (plan §9.3). "Use my location" asks the browser only
 * when clicked; when that is denied, times out or is unavailable, a message explains it and
 * the select remains the way to choose. Labelled controls, status in text (not colour).
 */
const MESSAGES: Partial<Record<string, string>> = {
  locating: "Finding your location…",
  denied: "Location permission was denied. Choose your city instead.",
  timeout: "Finding your location took too long. Choose your city instead.",
  unavailable: "Your location is not available. Choose your city instead.",
};

/**
 * `onCityChosen` is called after an explicit choice (menu or location button), never when
 * a saved location is restored, so a page can navigate on user action only; null is "All
 * cities", which also forgets the saved location. `value` is the city the page shows, when
 * that is not the saved one (a shared `?city=` link).
 */
export function CityPicker({
  onCityChosen,
  value,
}: { onCityChosen?: (slug: string | null) => void; value?: string | null } = {}) {
  const { city, cities, status, source, requestLocation, pickCity, forget } = useLocation();
  const id = useId();
  const message = MESSAGES[status];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={id} className="text-sm text-muted">
            City
          </label>
          <select
            id={id}
            value={(value === undefined ? city?.slug : value) ?? ""}
            onChange={(e) => {
              const slug = e.target.value || null;
              if (slug) pickCity(slug);
              else forget();
              onCityChosen?.(slug);
            }}
            className="rounded-md border border-control bg-background px-3 py-2 text-foreground"
          >
            <option value="">{ALL_CITIES}</option>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => requestLocation(onCityChosen)}
          disabled={status === "locating"}
          className="rounded-md border border-control px-3 py-2 font-medium hover:bg-surface disabled:opacity-60"
        >
          Use my location
        </button>
        {source !== null ? (
          <button type="button" onClick={forget} className="px-1 py-2 text-sm underline">
            Forget my location
          </button>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-muted">
        {message ??
          (source === "gps" && city ? `Showing ${city.name}, the city nearest to you.` : "")}
      </p>
    </div>
  );
}

import en from "../src/messages/en";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  formatDistance,
  haversineKm,
  nearestCity,
  sortByDistance,
} from "../src/features/location/distance";
import { GEO_OPTIONS, LocationProvider } from "../src/features/location/LocationProvider";
import { STORAGE_KEY } from "../src/features/location/storage";
import { useLocation } from "../src/features/location/useLocation";
import type { City } from "../src/lib/types";

/** P3-05 (plan §9.3 "Location flow"): distance, nearest city, sorting, and the provider in
 * the granted, denied, timeout, saved and storage-throws cases. */

const CITIES = JSON.parse(
  readFileSync(join(__dirname, "..", "..", "shared", "constants", "cities.json"), "utf8"),
) as City[];
const city = (slug: string): City => {
  const c = CITIES.find((x) => x.slug === slug);
  if (!c) throw new Error(slug);
  return c;
};

// Real cinema coordinates (scraper/config/cinemas.yml).
const CINEMAS = [
  { id: "cinepax-packages-mall", location: { lat: 31.47168923714777, lng: 74.35692149646812 } },
  {
    id: "universal-emporium-mall-lahore",
    location: { lat: 31.467151031607372, lng: 74.26677349646782 },
  },
  { id: "cinestar-township-lahore", location: { lat: 31.450402964635277, lng: 74.31080216763247 } },
  { id: "cinepax-ocean-mall", location: { lat: 24.82401989059472, lng: 67.03598697114558 } },
  { id: "cinepax-world-trade-center", location: { lat: 33.5215501394146, lng: 73.15827985420117 } },
];

describe("distance", () => {
  it("haversine matches known distances", () => {
    expect(haversineKm(city("lahore").center, city("lahore").center)).toBe(0);
    expect(haversineKm(city("lahore").center, city("karachi").center)).toBeGreaterThan(1000);
    expect(haversineKm(city("lahore").center, city("karachi").center)).toBeLessThan(1060);
    expect(haversineKm(city("lahore").center, city("islamabad").center)).toBeGreaterThan(250);
    expect(haversineKm(city("lahore").center, city("islamabad").center)).toBeLessThan(300);
  });

  it("nearest city", () => {
    expect(nearestCity({ lat: 31.45, lng: 74.3 }, CITIES)?.slug).toBe("lahore");
    expect(nearestCity({ lat: 24.9, lng: 67.1 }, CITIES)?.slug).toBe("karachi");
    expect(nearestCity({ lat: 33.52, lng: 73.15 }, CITIES)?.slug).toMatch(/islamabad|rawalpindi/);
    expect(nearestCity({ lat: 31.45, lng: 74.3 }, [])).toBeNull();
  });

  it("sorts cinemas for known coordinates (same order as the API's $geoNear)", () => {
    const sorted = sortByDistance(CINEMAS, { lat: 31.45, lng: 74.3 });
    expect(sorted.map((c) => c.id)).toEqual([
      "cinestar-township-lahore",
      "universal-emporium-mall-lahore",
      "cinepax-packages-mall",
      "cinepax-world-trade-center",
      "cinepax-ocean-mall",
    ]);
    expect(sorted.map((c) => Math.round(c.distanceKm * 10) / 10).slice(0, 3)).toEqual([
      1.0, 3.7, 5.9,
    ]);
    expect(CINEMAS[0]?.id).toBe("cinepax-packages-mall"); // input not mutated
  });

  it("formats distances", () => {
    expect(formatDistance(0.34, en)).toBe("350 m");
    expect(formatDistance(3.66, en)).toBe("3.7 km");
    expect(formatDistance(1031.4, en)).toBe("1031 km");
  });
});

// --- the provider ------------------------------------------------------------------------------

type Geo = Pick<Geolocation, "getCurrentPosition">;

function geolocation(impl: Geo["getCurrentPosition"] | undefined): ReturnType<typeof vi.fn> {
  const fn = vi.fn(impl);
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: impl ? { getCurrentPosition: fn } : undefined,
  });
  return fn;
}

const geoError = (code: 1 | 2 | 3) => ({
  code,
  message: "",
  PERMISSION_DENIED: 1,
  POSITION_UNAVAILABLE: 2,
  TIMEOUT: 3,
});

function Probe() {
  const loc = useLocation();
  return (
    <output data-testid="state">
      {JSON.stringify({
        status: loc.status,
        city: loc.city?.slug ?? null,
        source: loc.source,
        point: loc.point,
        restored: loc.restored,
      })}
    </output>
  );
}

const state = () => JSON.parse(screen.getByTestId("state").textContent ?? "{}");

/** The provider's actions, as the nav's city menu and Near me call them. */
function Controls() {
  const loc = useLocation();
  return (
    <>
      <button type="button" onClick={() => loc.requestLocation()}>
        Use my location
      </button>
      <button type="button" onClick={loc.forget}>
        Forget my location
      </button>
      <label>
        City
        <select
          value={loc.city?.slug ?? ""}
          onChange={(e) => (e.target.value ? loc.pickCity(e.target.value) : loc.forget())}
        >
          <option value="">All cities</option>
          {loc.cities.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

function renderLocation() {
  return render(
    <LocationProvider cities={CITIES}>
      <Controls />
      <Probe />
    </LocationProvider>,
  );
}

let fetchSpy: ReturnType<typeof vi.fn>;

beforeEach(() => {
  localStorage.clear();
  fetchSpy = vi.fn();
  vi.stubGlobal("fetch", fetchSpy);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  expect(fetchSpy).not.toHaveBeenCalled(); // coordinates are never sent anywhere
});

describe("LocationProvider", () => {
  it("starts on All cities and does not ask for the location on load", () => {
    const ask = geolocation(() => undefined);
    renderLocation();
    expect(state()).toMatchObject({
      status: "default",
      city: null,
      source: null,
      restored: true,
    });
    expect(ask).not.toHaveBeenCalled();
    expect(screen.getByLabelText("City")).toBeTruthy();
  });

  it("granted: the nearest city, saved in this browser only", () => {
    const ask = geolocation((ok) =>
      ok({ coords: { latitude: 24.9, longitude: 67.1 } } as GeolocationPosition),
    );
    renderLocation();
    fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
    expect(ask).toHaveBeenCalledWith(expect.any(Function), expect.any(Function), GEO_OPTIONS);
    expect(state()).toMatchObject({
      status: "ready",
      city: "karachi",
      source: "gps",
      point: { lat: 24.9, lng: 67.1 },
    });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}")).toMatchObject({
      citySlug: "karachi",
      source: "gps",
    });
  });

  it.each([
    [1, "denied"],
    [3, "timeout"],
    [2, "unavailable"],
  ] as const)("error code %i → %s, a city can still be chosen, nothing saved", (code, status) => {
    geolocation((_ok, fail) => fail?.(geoError(code) as GeolocationPositionError));
    renderLocation();
    fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
    expect(state()).toMatchObject({ status, city: null, point: null });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    fireEvent.change(screen.getByLabelText("City"), { target: { value: "islamabad" } });
    expect(state()).toMatchObject({ status: "ready", city: "islamabad", source: "city" });
  });

  it("the picker's All cities forgets a chosen city", () => {
    renderLocation();
    const select = screen.getByLabelText("City") as HTMLSelectElement;
    expect(select.value).toBe(""); // All cities
    expect(select.options[0]?.textContent).toBe("All cities");
    fireEvent.change(select, { target: { value: "karachi" } });
    expect(state()).toMatchObject({ status: "ready", city: "karachi", source: "city" });
    fireEvent.change(select, { target: { value: "" } });
    expect(state()).toMatchObject({ status: "default", city: null, source: null });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("no geolocation API at all → unavailable", () => {
    geolocation(undefined);
    renderLocation();
    fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
    expect(state().status).toBe("unavailable");
  });

  it("saved: restored after mount, without asking the browser", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        point: { lat: 33.52, lng: 73.15 },
        citySlug: "islamabad",
        source: "gps",
        savedAt: "2026-11-30T10:00:00Z",
      }),
    );
    const ask = geolocation(() => undefined);
    renderLocation();
    expect(state()).toMatchObject({ status: "ready", city: "islamabad", source: "gps" });
    expect(ask).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Forget my location" }));
    expect(state()).toMatchObject({ status: "default", city: null, source: null });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it.each([
    "not json",
    JSON.stringify({
      point: { lat: 999, lng: 0 },
      citySlug: "lahore",
      source: "gps",
      savedAt: "x",
    }),
    JSON.stringify({
      point: { lat: 31, lng: 74 },
      citySlug: "atlantis",
      source: "gps",
      savedAt: "x",
    }),
  ])("a corrupt or unknown saved value is ignored: %s", (raw) => {
    localStorage.setItem(STORAGE_KEY, raw);
    renderLocation();
    expect(state()).toMatchObject({ status: "default", city: null });
  });

  it("storage throws on every access: the site still works", () => {
    for (const method of ["getItem", "setItem", "removeItem"] as const)
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new DOMException("denied", "SecurityError");
      });
    geolocation((ok) =>
      ok({ coords: { latitude: 31.45, longitude: 74.3 } } as GeolocationPosition),
    );
    renderLocation();
    expect(state()).toMatchObject({ status: "default", restored: true });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
    });
    expect(state()).toMatchObject({ status: "ready", city: "lahore", source: "gps" });
    fireEvent.click(screen.getByRole("button", { name: "Forget my location" }));
    expect(state().status).toBe("default");
  });

  it("useLocation outside the provider is a clear error", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow("inside <LocationProvider>");
  });
});

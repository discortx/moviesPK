"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useMemo } from "react";
import { sortByDistance } from "../features/location/distance";
import { CityPicker } from "../features/location/CityPicker";
import { useLocation } from "../features/location/useLocation";
import { LANGUAGE_NAMES } from "../features/movies/filters";
import {
  TIME_WINDOWS,
  matchesShowtime,
  parseShowtimeFilters,
  showtimeOptions,
  type TimeWindow,
} from "../features/showtimes/filters";
import { browserGet } from "../lib/api";
import { addDays, formatPktDay, pktDate } from "../lib/time";
import type { Cinema, Movie, Showtime } from "../lib/types";
import { CinemaShowtimeList, type CinemaShows } from "./CinemaShowtimeList";

/**
 * A movie's showtimes for one city and date (plan P3-07, §9.3), loaded in the browser from
 * the same-origin API. The city is `?city=` (shareable) or else the user's city; cinemas are
 * sorted by approximate distance when the user's point is known. Date, format, language and
 * time window live in the URL.
 */
export const DAYS_AHEAD = 7;

interface Payload {
  movie: Movie;
  city: string;
  date: string;
  cinemas: { cinema: Cinema; showtimes: Showtime[] }[];
}

export function MovieShowtimes({ slug, title }: { slug: string; title: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const location = useLocation();

  const today = pktDate();
  const urlCity = params.get("city");
  const city = location.cities.find((c) => c.slug === urlCity) ?? location.city;
  const rawDate = params.get("date");
  const date =
    rawDate !== null && rawDate >= today && rawDate <= addDays(today, DAYS_AHEAD) ? rawDate : today;
  const urlFilters = parseShowtimeFilters(new URLSearchParams(params.toString()));

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value === null) next.delete(key);
    else next.set(key, value);
    const qs = next.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const query = useQuery({
    queryKey: ["movie-showtimes", slug, city.slug, date],
    queryFn: () => browserGet<Payload>(`movies/${slug}/showtimes?city=${city.slug}&date=${date}`),
  });

  const allShows = useMemo(
    () => query.data?.data.cinemas.flatMap((c) => c.showtimes) ?? [],
    [query.data],
  );
  const options = useMemo(() => showtimeOptions(allShows), [allShows]);
  // URL values that are not in today's payload are ignored (as on the city page).
  const filters = {
    ...urlFilters,
    format:
      urlFilters.format && options.format.includes(urlFilters.format) ? urlFilters.format : null,
    lang: urlFilters.lang && options.lang.includes(urlFilters.lang) ? urlFilters.lang : null,
  };

  const groups: CinemaShows[] = useMemo(() => {
    const raw = (query.data?.data.cinemas ?? [])
      .map((g) => ({ ...g, showtimes: g.showtimes.filter((s) => matchesShowtime(s, filters)) }))
      .filter((g) => g.showtimes.length > 0);
    const point = location.source === "gps" ? location.point : null;
    if (point === null) {
      return [...raw].sort((a, b) => a.cinema.name.localeCompare(b.cinema.name));
    }
    return sortByDistance(
      raw.map((g) => ({ ...g, location: g.cinema.location })),
      point,
    ).map(({ cinema, showtimes, distanceKm }) => ({ cinema, showtimes, distanceKm }));
  }, [query.data, filters.format, filters.lang, filters.time, location.source, location.point]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section aria-labelledby={`${id}-h`} className="flex flex-col gap-4">
      <h2 id={`${id}-h`} className="text-xl font-semibold">
        Showtimes in {city.name}
      </h2>
      <CityPicker onCityChosen={(slug) => setParam("city", slug)} />

      <nav aria-label="Date" className="flex gap-2 overflow-x-auto pb-1">
        {Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => addDays(today, i)).map((d, i) => (
          <button
            key={d}
            type="button"
            aria-pressed={d === date}
            onClick={() => setParam("date", d === today ? null : d)}
            className={`shrink-0 rounded-md border px-3 py-2 text-sm ${
              d === date ? "border-foreground font-semibold" : "border-border"
            }`}
          >
            {i === 0 ? "Today" : i === 1 ? "Tomorrow" : formatPktDay(d)}
          </button>
        ))}
      </nav>

      <form
        className="flex flex-wrap items-end gap-3"
        aria-label="Filter showtimes"
        onSubmit={(e) => e.preventDefault()}
      >
        {options.format.length > 1 ? (
          <Select
            id={`${id}-format`}
            label="Format"
            value={filters.format}
            onChange={(v) => setParam("format", v)}
            options={options.format.map((f) => [f, f])}
          />
        ) : null}
        {options.lang.length > 1 ? (
          <Select
            id={`${id}-lang`}
            label="Language"
            value={filters.lang}
            onChange={(v) => setParam("lang", v)}
            options={options.lang.map((l) => [l, LANGUAGE_NAMES[l] ?? l])}
          />
        ) : null}
        <Select
          id={`${id}-time`}
          label="Time"
          value={filters.time}
          onChange={(v) => setParam("time", v)}
          options={(Object.keys(TIME_WINDOWS) as TimeWindow[]).map((k) => [
            k,
            TIME_WINDOWS[k].label,
          ])}
        />
      </form>

      {query.isPending ? (
        <p role="status">Loading showtimes…</p>
      ) : query.isError ? (
        <p role="status">
          Showtimes could not be loaded.{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            Try again
          </button>
        </p>
      ) : groups.length === 0 ? (
        <p role="status">
          {allShows.length === 0
            ? `${title} has no showtimes in ${city.name} on this day.`
            : "No showtime matches these filters."}
        </p>
      ) : (
        <CinemaShowtimeList groups={groups} />
      )}
    </section>
  );
}

function Select({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  options: [string, string][];
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className="rounded-md border border-border bg-background px-3 py-2 text-foreground"
      >
        <option value="">All</option>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}

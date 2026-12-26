"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { makeQuery } from "@/lib/api";
import { CITIES, type City, findNearestCity } from "@/lib/cities";
import { NearMeButton } from "./NearMeButton";

interface Props {
  city?: City;
  /** The page the visitor is on, for example "/movies". */
  path: string;
  /** The day in the address. It stays the same when the city changes. */
  date?: string;
}

/** The button with the chosen city. It opens a small window with all cities. */
export function CityMenu({ city, path, date }: Props) {
  const router = useRouter();
  const menu = useRef<HTMLDivElement>(null);
  const close = () => menu.current?.hidePopover();

  /** Movie and cinema lists stay open with a new "?city=". Other pages go to the city's own page. */
  function cityHref(slug?: string): string {
    if (path.startsWith("/movies") || path === "/cinemas") {
      return path + makeQuery({ city: slug, date });
    }
    return slug ? `/${slug}` : "/";
  }

  return (
    <div className="city-menu">
      {/* "popover" is part of HTML: the browser opens it, and closes it on Esc or a click outside. */}
      <button type="button" className="city-button" popoverTarget="city-list">
        {city?.name ?? "All cities"} <span aria-hidden="true">▾</span>
      </button>
      <div id="city-list" className="city-list" popover="auto" ref={menu}>
        <NearMeButton
          onFound={(place) => {
            close();
            router.push(cityHref(findNearestCity(place).slug));
          }}
        />
        <nav aria-label="Choose your city">
          <Link href={cityHref()} onClick={close} aria-current={city ? undefined : "true"}>
            All cities
          </Link>
          {CITIES.map(({ slug, name }) => (
            <Link
              key={slug}
              href={cityHref(slug)}
              onClick={close}
              aria-current={slug === city?.slug ? "true" : undefined}
            >
              {name}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

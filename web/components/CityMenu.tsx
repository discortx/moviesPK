"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { CITIES, type City, findNearestCity } from "@/lib/cities";
import { NearMeButton } from "./NearMeButton";

/** Pages that can show one city with "?city=". From any other page we open the city's own page. */
function cityHref(path: string, slug?: string): string {
  if (path.startsWith("/movies") || path === "/cinemas") {
    return slug ? `${path}?city=${slug}` : path;
  }
  return slug ? `/${slug}` : "/";
}

/** The button with the chosen city. It opens a small window with all cities. */
export function CityMenu({ city, path }: { city?: City; path: string }) {
  const router = useRouter();
  const menu = useRef<HTMLDivElement>(null);
  const close = () => menu.current?.hidePopover();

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
            router.push(cityHref(path, findNearestCity(place).slug));
          }}
        />
        <nav aria-label="Choose your city">
          <Link href={cityHref(path)} onClick={close} aria-current={city ? undefined : "true"}>
            All cities
          </Link>
          {CITIES.map(({ slug, name }) => (
            <Link
              key={slug}
              href={cityHref(path, slug)}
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

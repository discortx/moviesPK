"use client"; // usePathname and useSearchParams work only in the browser

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { findCity } from "@/lib/cities";
import { SITE_NAME } from "@/lib/site";
import { CityMenu } from "./CityMenu";

export function Navbar() {
  const path = usePathname();
  const query = useSearchParams();

  // The chosen city is in the address: "/lahore" or "/movies?city=lahore".
  const city = findCity(path.slice(1)) ?? findCity(query.get("city") ?? undefined);
  const cityQuery = city ? `?city=${city.slug}` : "";
  const searchText = query.get("q") ?? "";

  const links = [
    {
      text: "Home",
      href: city ? `/${city.slug}` : "/",
      active: path === "/" || path === `/${city?.slug}`,
    },
    { text: "Movies", href: `/movies${cityQuery}`, active: path.startsWith("/movies") },
    { text: "Cinemas", href: `/cinemas${cityQuery}`, active: path.startsWith("/cinemas") },
  ];

  return (
    <header className="navbar">
      <Link href="/" className="navbar-logo">
        <span className="navbar-mark" aria-hidden="true">
          CW
        </span>
        <span className="navbar-name">{SITE_NAME}</span>
      </Link>

      {/* A normal HTML form: pressing Enter opens /search?q=... */}
      <form action="/search" role="search" className="navbar-search" key={searchText}>
        <input
          type="search"
          name="q"
          defaultValue={searchText}
          minLength={2}
          maxLength={40}
          required
          aria-label="Search for a movie or cinema"
          placeholder="Search"
        />
      </form>

      <nav aria-label="Main">
        {links.map(({ text, href, active }) => (
          <Link key={text} href={href} aria-current={active ? "page" : undefined}>
            {text}
          </Link>
        ))}
      </nav>
      <CityMenu city={city} path={path} date={query.get("date") ?? undefined} />
    </header>
  );
}

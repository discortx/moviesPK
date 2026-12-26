"use client"; // usePathname works only in the browser

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE_NAME } from "@/lib/site";

const LINKS = [
  { href: "/", text: "Home" },
  { href: "/movies", text: "Movies" },
  { href: "/cinemas", text: "Cinemas" },
  { href: "/search", text: "Search" },
];

export function Navbar() {
  const path = usePathname();

  return (
    <header className="navbar">
      <Link href="/" className="navbar-logo">
        <span className="navbar-mark" aria-hidden="true">
          CW
        </span>
        <span className="navbar-name">{SITE_NAME}</span>
      </Link>
      <nav aria-label="Main">
        {LINKS.map(({ href, text }) => {
          // "/movies/dune" is part of "/movies", but every path starts with "/".
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}>
              {text}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

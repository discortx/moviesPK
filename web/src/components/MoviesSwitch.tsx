"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { Link } from "./LocaleLink";

/**
 * "Now showing | Coming soon" under the heading of /movies and /coming-soon (design.md M34):
 * only under 900px, where the nav's tabs are behind the menu button (globals.css).
 */
export function MoviesSwitch({ on }: { on: "now" | "soon" }) {
  const msg = useMessages();
  const item = (key: "now" | "soon", href: string, text: string) => (
    <Link href={href} aria-current={on === key ? "page" : undefined}>
      {text}
    </Link>
  );
  return (
    <nav aria-label={msg.movies} className="movies-switch">
      {item("now", "/movies", msg.home.now)}
      {item("soon", "/coming-soon", msg.soon.title)}
    </nav>
  );
}

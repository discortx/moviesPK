import Link from "next/link";
import type { ReactNode } from "react";
import { CITIES } from "../lib/cities";
import { CONTACT_EMAIL, SITE_NAME } from "../lib/site";
import { TmdbLogo } from "./TmdbLogo";

/**
 * Site footer (plan P3-04, §11.3.5; ui.md §6): link groups (`<details>` on a phone, shown
 * open as columns on a wide screen; no JS), the booking reminder, and the TMDB logo and notice.
 * The notice is the wording TMDB's API terms (§3) require, naming the site; the logo stays
 * smaller than the site's name.
 */
export const TMDB_NOTICE = `${SITE_NAME} uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.`;

interface Item {
  href: string;
  text: string;
}

const GROUPS: { title: string; items: Item[] }[] = [
  { title: "Cities", items: CITIES.map((c) => ({ href: `/${c.slug}`, text: c.name })) },
  {
    title: "Browse",
    items: [
      { href: "/", text: "Movies" },
      { href: "/#cinemas", text: "Cinemas" },
      { href: "/near-me", text: "Near me" },
      { href: "/search", text: "Search" },
    ],
  },
  {
    title: SITE_NAME,
    items: [
      { href: "/about", text: "About" },
      { href: "/privacy", text: "Privacy" },
      { href: "/status", text: "Status" },
      { href: `mailto:${CONTACT_EMAIL}`, text: "Contact" },
    ],
  },
];

function Links({ items, columns }: { items: Item[]; columns?: boolean }) {
  return (
    <ul className={`flex flex-col gap-2 ${columns ? "sm:grid sm:grid-cols-2 sm:gap-x-6" : ""}`}>
      {items.map((i) => (
        <li key={i.href}>
          {i.href.startsWith("mailto:") ? (
            <a href={i.href} className="text-muted no-underline hover:text-foreground">
              {i.text}
            </a>
          ) : (
            <Link href={i.href} className="text-muted no-underline hover:text-foreground">
              {i.text}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

/** One group: a `<details>` on a phone; a plain column from 768px (globals.css). */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="footer-group group border-b border-border md:border-0">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-medium md:min-h-0 md:pb-3 [&::-webkit-details-marker]:hidden">
        {title}
        <span
          aria-hidden="true"
          className="text-muted transition-transform duration-(--motion-base) group-open:rotate-180 md:hidden"
        >
          ▾
        </span>
      </summary>
      <div className="pb-4 md:pb-0">{children}</div>
    </details>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border bg-surface">
      <div className="mx-auto flex max-w-(--container-max) flex-col gap-8 px-(--page-x) py-10 text-sm">
        <nav aria-label="Site" className="grid gap-0 md:grid-cols-[2fr_1fr_1fr] md:gap-10">
          {GROUPS.map((g) => (
            <Group key={g.title} title={g.title}>
              <Links items={g.items} columns={g.title === "Cities"} />
            </Group>
          ))}
        </nav>
        <div className="flex flex-col gap-3 border-t border-border pt-6 text-muted">
          <p>Showtimes come from cinema websites. Always confirm on the cinema&apos;s site.</p>
          <div className="flex items-center gap-3">
            <a
              href="https://www.themoviedb.org/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="The Movie Database (TMDB)"
              className="shrink-0"
            >
              <TmdbLogo idSuffix="footer" className="h-3 w-auto" />
            </a>
            <p>{TMDB_NOTICE}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

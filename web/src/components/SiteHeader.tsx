import Link from "next/link";
import { SiteNav } from "./SiteNav";

/**
 * Site header (plan P3-04, ui.md §2). With scripting on it is the floating nav
 * ({@link SiteNav}). With scripting off the capsule cannot open, so it is hidden and a plain
 * bar of links takes its place.
 */
export function SiteHeader() {
  return (
    <>
      <noscript>
        <style>{".nav-header,.nav-shadow{display:none}"}</style>
        <nav aria-label="Primary" className="border-b border-border bg-surface">
          <ul className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
            <li className="mr-auto font-semibold">
              <Link href="/" className="text-foreground no-underline">
                MoviesPK
              </Link>
            </li>
            <li>
              <Link href="/search">Search</Link>
            </li>
            <li>
              <Link href="/near-me">Near me</Link>
            </li>
            <li>
              <Link href="/about">About</Link>
            </li>
          </ul>
        </nav>
      </noscript>
      <SiteNav />
    </>
  );
}

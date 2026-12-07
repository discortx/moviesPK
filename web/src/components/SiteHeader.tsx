import Link from "next/link";

/** Site header (plan P3-04): the wordmark and the two tools, search and "near me". */
export function SiteHeader() {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-semibold text-foreground no-underline">
          Movies<span className="text-accent">PK</span>
        </Link>
        <nav aria-label="Main">
          <ul className="flex gap-4 text-sm font-medium">
            <li>
              <Link href="/search" className="text-muted no-underline hover:text-foreground">
                Search
              </Link>
            </li>
            <li>
              <Link href="/near-me" className="text-muted no-underline hover:text-foreground">
                Near me
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

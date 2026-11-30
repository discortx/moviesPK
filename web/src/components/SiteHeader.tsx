import Link from "next/link";

/** Site header (plan P3-04). Navigation to search and "near me" arrives with those pages. */
export function SiteHeader() {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-semibold text-foreground no-underline">
          Movies<span className="text-accent">PK</span>
        </Link>
        <p className="text-sm text-muted">Showtimes at cinemas in Pakistan</p>
      </div>
    </header>
  );
}

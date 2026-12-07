"use client";

import Link from "next/link";

/**
 * Route error boundary (plan §9.3, P3-04): MoviesPK styling, "Try again" and a link home.
 * No stack trace or error text is shown, no posters are loaded, and the page is not
 * indexed (React hoists the <meta> into the document head).
 */
export default function RouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-4 py-16">
      <meta name="robots" content="noindex, nofollow" />
      <title>Something went wrong · MoviesPK</title>
      <p className="text-sm font-semibold tracking-wide text-accent">Error</p>
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted">
        This part of the page could not be shown. Showtimes are usually back after a retry.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background hover:opacity-85 active:opacity-75"
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-md border border-control px-4 py-2 font-medium text-foreground no-underline hover:bg-surface"
        >
          Go to the home page
        </Link>
      </div>
    </main>
  );
}

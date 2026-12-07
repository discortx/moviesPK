"use client";

import "./globals.css";

/**
 * Root-layout failure (plan §9.3, P3-04). The layout is not rendered here, so this page has
 * its own <html>/<body> with the same design tokens (globals.css). No stack trace, no
 * posters, not indexed; a plain link home (no client navigation is assumed to work).
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <head>
        <meta name="robots" content="noindex, nofollow" />
        <title>Something went wrong · MoviesPK</title>
      </head>
      <body className="flex min-h-screen flex-col">
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-4 py-16">
          <p className="text-lg font-semibold">
            Movies<span className="text-accent">PK</span>
          </p>
          <h1 className="text-2xl font-semibold">Something went wrong</h1>
          <p className="text-muted">The site could not be shown. Please try again in a moment.</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-md bg-foreground px-4 py-2 font-medium text-background hover:opacity-85 active:opacity-75"
            >
              Try again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the app shell failed; a full page load is the safe way home */}
            <a
              href="/"
              className="rounded-md border border-control px-4 py-2 font-medium text-foreground no-underline hover:bg-surface"
            >
              Go to the home page
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}

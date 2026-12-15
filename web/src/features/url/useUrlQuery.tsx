"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useLayoutEffect, useState, type ReactNode } from "react";

/**
 * The page URL's query string, for a client view that is pre-rendered on the server.
 *
 * Calling `useSearchParams` in a statically rendered page makes Next skip its Suspense
 * boundary on the server and render that whole boundary from scratch in the browser: the
 * server's HTML for it is thrown away, and every element is created, laid out and painted
 * again (`<!--$!-->` in the page). For the city page's programme (day tabs, filters, poster
 * grid, cinemas) that doubled the work on the main thread while the page was loading.
 *
 * Here only `reader` (renders nothing) sits in that client-only boundary. The view renders
 * with an empty query on the server and while it hydrates, so React reuses the server's HTML;
 * the reader then passes in the real query, before the browser paints (a layout effect), and
 * again whenever it changes (`router.replace`, Back and Forward). With no query in the URL,
 * the usual case, nothing renders a second time.
 *
 * Put `reader` anywhere in the view's output.
 */
export function useUrlQuery(): { query: string; reader: ReactNode } {
  const [query, setQuery] = useState("");
  return {
    query,
    reader: (
      <Suspense fallback={null}>
        <QueryReader onQuery={setQuery} />
      </Suspense>
    ),
  };
}

function QueryReader({ onQuery }: { onQuery: (query: string) => void }) {
  const query = useSearchParams().toString();
  useLayoutEffect(() => onQuery(query), [query, onQuery]);
  return null;
}

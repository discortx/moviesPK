"use client";

import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

/** Builds the page's next query string ("?a=1", or "" for none); see {@link useUrlQuery}. */
export type AskQuery = (change: (params: URLSearchParams) => URLSearchParams | string) => string;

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
 *
 * To change the query, build it with `ask` and pass it to `router.replace`. A replace reaches
 * `query` only after a trip to the server, so a second choice made before then must start from
 * the first one, not from the query on screen, or the first is lost. `ask` remembers the
 * queries asked for and not shown yet, oldest first. `latest` is the newest of them (`query`
 * when none is waiting): controls drawn from it answer a tap at once.
 */
export function useUrlQuery(): {
  query: string;
  latest: string;
  ask: AskQuery;
  reader: ReactNode;
} {
  const [query, setQuery] = useState("");
  const [latest, setLatest] = useState("");
  const shown = useRef("");
  const asked = useRef<string[]>([]);

  const settle = useCallback((now: string) => {
    // A query that is not one of ours (Back, a link) wins: what was pending is forgotten.
    const at = asked.current.lastIndexOf(now);
    asked.current = at < 0 ? [] : asked.current.slice(at + 1);
    shown.current = now;
    setQuery(now);
    setLatest(asked.current.at(-1) ?? now);
  }, []);

  const ask = useCallback<AskQuery>((change) => {
    const base = asked.current.at(-1) ?? shown.current;
    const next = new URLSearchParams(change(new URLSearchParams(base))).toString();
    if (next !== base) asked.current.push(next);
    setLatest(next);
    return next ? `?${next}` : "";
  }, []);

  // Back, Forward and a followed link drop a pending choice, also when they arrive at the query
  // already shown. Capture: HistoryTransition can stop popstate before later listeners hear it.
  useEffect(() => {
    const forget = () => {
      asked.current = [];
      setLatest(shown.current);
    };
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (link && link.getAttribute("target") !== "_blank") forget();
    };
    window.addEventListener("popstate", forget, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("popstate", forget, true);
      window.removeEventListener("click", onClick, true);
    };
  }, []);

  return {
    query,
    latest,
    ask,
    reader: (
      <Suspense fallback={null}>
        <QueryReader onQuery={settle} />
      </Suspense>
    ),
  };
}

function QueryReader({ onQuery }: { onQuery: (query: string) => void }) {
  const query = useSearchParams().toString();
  useLayoutEffect(() => onQuery(query), [query, onQuery]);
  return null;
}

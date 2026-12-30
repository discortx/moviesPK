"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";
import { armReturn, returnCard } from "./cardMotion";

/**
 * Back and Forward with the poster morph (globals.css, "shared-element poster morph").
 *
 * Link clicks run as View Transitions through React's <ViewTransition>. A move that starts
 * inside the browser's own `popstate` event does not: React finishes it at once so that the
 * browser can restore the scroll position (it checks `window.event`). So while a movie page
 * shows, `HistoryHold` keeps the event from Next and, a moment later and outside it, moves
 * Next to the page the browser is now on (`router.replace` of that URL, no scroll). React
 * runs that as a View Transition and the poster shrinks back into its slot.
 *
 * Listeners on `window` run in the order they were added, so the hold must be added before
 * Next's own. It is: `HistoryHold` sits in the root layout outside any Suspense boundary,
 * and its effect runs before the router's (children's effects run first).
 *
 * Because no move happens inside `popstate` any more, the browser cannot restore the scroll
 * position, so this keeps it for every Back and Forward, held or not: scroll restoration is
 * manual, each page's position is noted as it scrolls, and after Back or Forward
 * `HistoryScroll` puts the page back at its place in a layout effect, before a View
 * Transition captures it.
 *
 * A new page opened by a link starts at its top. Next puts it there when it commits, but a
 * scroll gesture still running at that moment (the wheel or a touchpad's glide, which the old
 * page, still on screen while the new one is fetched, goes on receiving) would carry on into
 * the new page and, being short, leave it at its very bottom. So when a gesture was running at
 * the commit, `holdTop` keeps the page at its top until that gesture ends; the next gesture (after
 * a pause, or a key or pointer press) is the reader's and scrolls as usual.
 *
 * Nothing is held (Next gets the event at once, nothing morphs) when the browser has no View
 * Transitions, motion is reduced, the browser has already animated the move itself (a swipe
 * back, `hasUAVisualTransition`), or the page shown is not a movie page.
 */

/** Scroll positions by page (path and query). */
const positions = new Map<string, number>();
let shownKey = "";
/** The page the last Back or Forward went to, and when: its commit restores the scroll. */
let traversed: { key: string; at: number } | null = null;
/** Page key as HistoryScroll builds it (path, and the query as URLSearchParams prints it). */
const pageKey = (path: string, query: string) => (query ? `${path}?${query}` : path);

/**
 * Scroll gestures, told apart by the time the browser stamped on each input (`timeStamp`, which
 * is not affected by the page being busy: a page committing is exactly when handlers run late).
 * A run of wheel or touch moves with no pause over GESTURE_GAP_MS is one gesture. The gesture is
 * the reader's own on the page shown if it began after that page opened; so is a key press or a
 * pointer press (the scrollbar too).
 */
let lastMoveAt = -Infinity;
let openedAt = -Infinity;
let own = true;
const GESTURE_GAP_MS = 350;
/**
 * How long a page is held at its top against the gesture that was running when it opened, from
 * the moment it is drawn: a slow device can take a second to get there, and until then the
 * reader is still scrolling the old page.
 */
const HOLD_TOP_MS = 1500;
/** Puts the page back at its top while it is held there; null when it is not. */
let hold: (() => void) | null = null;
/** Ends the hold, if there is one. */
let release = () => {};

function noteMove(e: Event) {
  if (e.timeStamp - lastMoveAt > GESTURE_GAP_MS) own = e.timeStamp >= openedAt;
  lastMoveAt = e.timeStamp;
  hold?.(); // the scroll may have come before this handler ran
}
const noteStart = (e: Event) => {
  if (e.timeStamp >= openedAt) own = true;
};

/**
 * Keeps the page that has just opened at its top while the gesture running now goes on. Whether
 * one is running is not known yet: if the page was busy, its moves are still queued. So this
 * always listens, and acts once a move of that gesture has been seen; a scroll with no such
 * move (a script, find in page) is left alone.
 */
function holdTop() {
  release();
  openedAt = performance.now();
  own = false;
  const toTop = () => {
    if (own) return release(); // the reader has started again
    if (lastMoveAt > openedAt - GESTURE_GAP_MS && window.scrollY > 0)
      window.scrollTo({ top: 0, behavior: "instant" });
  };
  let until = 0;
  // The second frame: the first runs before the new page is drawn.
  let raf = requestAnimationFrame(() => {
    raf = requestAnimationFrame(() => {
      until = window.setTimeout(release, HOLD_TOP_MS);
    });
  });
  release = () => {
    hold = null;
    removeEventListener("scroll", toTop);
    cancelAnimationFrame(raf);
    clearTimeout(until);
  };
  hold = toTop;
  addEventListener("scroll", toTop, { passive: true });
}

function holdForMorph(e: PopStateEvent): boolean {
  return (
    typeof document.startViewTransition === "function" &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !(e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition &&
    // A movie page (its poster flies home) or a cinema page (its logo and name do).
    document.querySelector(".detail-poster, .cinema-hero") !== null
  );
}

/** Holds Back and Forward from a movie page for the morph, and notes scroll positions. */
export function HistoryHold() {
  const router = useRouter();

  useEffect(() => {
    history.scrollRestoration = "manual";
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => positions.set(shownKey, window.scrollY));
    };
    const onPop = (e: PopStateEvent) => {
      // Its commit can come late (a slow phone, or the page still to fetch): wait for that
      // page rather than a fixed time, for 10 seconds at most.
      traversed = {
        key: pageKey(location.pathname, new URLSearchParams(location.search).toString()),
        at: performance.now(),
      };
      if (!holdForMorph(e)) return;
      e.stopImmediatePropagation();
      const href = location.pathname + location.search + location.hash;
      const leaving = document.querySelector<HTMLElement>("[data-movie]")?.dataset.movie;
      if (leaving) armReturn(leaving);
      // The cards come back around the poster as it flies home (cardMotion.ts).
      setTimeout(() => router.replace(href, { scroll: false }), 0);
    };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("wheel", noteMove, { passive: true });
    addEventListener("touchmove", noteMove, { passive: true });
    addEventListener("pointerdown", noteStart, { passive: true });
    addEventListener("keydown", noteStart);
    addEventListener("popstate", onPop);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("wheel", noteMove);
      removeEventListener("touchmove", noteMove);
      removeEventListener("pointerdown", noteStart);
      removeEventListener("keydown", noteStart);
      removeEventListener("popstate", onPop);
      cancelAnimationFrame(raf);
      history.scrollRestoration = "auto";
    };
  }, [router]);

  return null;
}

/** How long a link that had focus after Back is given it again if the page redraws it. */
const KEEP_FOCUS_MS = 3000;

/**
 * Focuses a link of the page Back has opened, and again if that link is replaced while the page
 * settles (a movie page draws every city's cinemas, then its address's city), until the reader
 * does something or leaves.
 */
function keepFocus(key: string, find: () => HTMLElement | null | undefined) {
  const focus = () => find()?.focus({ preventScroll: true });
  focus();
  const own = ["pointerdown", "keydown"];
  const stop = () => {
    redrawn.disconnect();
    clearTimeout(until);
    own.forEach((type) => removeEventListener(type, stop));
  };
  const redrawn = new MutationObserver(() => {
    if (shownKey !== key) stop();
    else if (document.activeElement === document.body) focus();
  });
  redrawn.observe(document.body, { childList: true, subtree: true });
  const until = window.setTimeout(stop, KEEP_FOCUS_MS);
  own.forEach((type) => addEventListener(type, stop));
}

/** After Back or Forward, puts the page back where it was. Reads the query: needs Suspense. */
export function HistoryScroll() {
  const path = usePathname();
  const query = useSearchParams().toString();
  const key = pageKey(path, query);

  // Instantly, before a View Transition captures the new page. Back from a movie page also
  // puts focus back on that movie's card, as a keyboard user left it.
  useLayoutEffect(() => {
    const left = shownKey;
    shownKey = key;
    const back = traversed;
    traversed = null; // the first page shown after Back or Forward, whichever it is
    if (!back || back.key !== key || performance.now() - back.at > 10_000) {
      // A new page opened by a link (not the same page with another query, which keeps its
      // place on purpose, nor a jump to an anchor): it is at its top; hold it there.
      if (left !== "" && left.split("?")[0] !== path && !location.hash) holdTop();
      return;
    }
    release(); // the page left may have only just opened
    const top = positions.get(key) ?? 0;
    window.scrollTo({ top, behavior: "instant" });
    // Hold it while the page settles, for a second at most, unless the reader scrolls first:
    // content may still be coming in (too short to get there yet), or something above may
    // still change size, which would move the page under the reader.
    const stop = () => {
      follow.disconnect();
      clearTimeout(until);
      removeEventListener("wheel", stop);
      removeEventListener("touchstart", stop);
      removeEventListener("keydown", stop);
    };
    const follow = new ResizeObserver(() => window.scrollTo({ top, behavior: "instant" }));
    follow.observe(document.body);
    const until = window.setTimeout(stop, 1000);
    addEventListener("wheel", stop, { passive: true });
    addEventListener("touchstart", stop, { passive: true });
    addEventListener("keydown", stop);
    // The card that was clicked, not another card of the same movie (cardMotion.ts).
    const slug = /^(?:\/ur)?\/movies\/([^/?]+)/.exec(left)?.[1];
    if (slug)
      keepFocus(key, () =>
        returnCard(decodeURIComponent(slug))?.querySelector<HTMLElement>(
          'a:not([aria-hidden="true"])', // a cinema card's poster link is hidden
        ),
      );
    // Back from a cinema page: that cinema's link (a cinema is on a page once).
    const cinema = /^(?:\/ur)?\/cinemas\/([^/?]+)/.exec(left)?.[1];
    if (cinema) {
      const id = decodeURIComponent(cinema);
      keepFocus(key, () =>
        document.querySelector<HTMLElement>(
          `main :is(a[href$="/cinemas/${id}"], a[href*="/cinemas/${id}?"])`,
        ),
      );
    }
  }, [key, path]);

  return null;
}

"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useCityMenuOpener, usePageScope } from "../features/location/PageScope";
import { useLocation } from "../features/location/useLocation";
import { normalizeQuery, searchable, wordPrefixMatch } from "../features/search/match";
import { useSearchableMovies } from "../features/movies/useSearchableMovies";
import { label, shownGenres } from "../features/movies/filters";
import { posterUrl } from "../lib/images";
import { browserGet } from "../lib/api";
import { ALL_CITIES, CITIES, cityParam } from "../lib/cities";
import { SITE_NAME } from "../lib/site";
import type { Cinema, Movie } from "../lib/types";

/**
 * The site nav: a full-width bar at the top of the screen that stays there (design.md §D,
 * restyled 2026-12-14). It never collapses; only search opens and closes inside it.
 *
 * - From 900px: the name (`SITE_NAME`, a logo can go beside it later) and the tabs (Movies,
 *   Cinemas; the current one is a filled pill) on the left; a "Search" pill and the city
 *   picker on the right. Opening search grows the field leftwards out of the pill (`slide`,
 *   below); closing runs the same in reverse.
 * - Under 900px: the bar holds the name and the city, and a tab bar along the bottom of the
 *   screen holds Movies, Cinemas and Search. Search opens over the whole top bar, with a Back
 *   button.
 * - About, Privacy, Status and Contact are in the footer only (design.md §0.6: no More menu).
 *   Near me is part of Cinemas: "Use my location" is in the city menu and on /cinemas.
 *
 * Search makes no request per keystroke (plan P3-09): it filters the city's movie and cinema
 * lists (the same cached requests as /search), loaded when search starts, by title and by
 * genre; when nothing showing today or tomorrow matches, it asks the search API once typing
 * pauses. The dropdown (owner, 2026-12-17) has three states that crossfade while its height
 * eases: the city's most-shown movies while the box is empty ("Popular in …"), grouped
 * matches with small poster thumbnails (w185) and cinema addresses, and "Nothing matches"
 * with suggestions that fill the box. Enter goes to /search?q=, the page with every match (on that page the box opens
 * with its query). `/` opens it from anywhere but a text field. Without
 * JavaScript the links work and both Search links go to the /search page.
 */

const MAX_MOVIES = 5;
/** Pause in typing before the nav asks the search API (only when nothing local matches). */
export const API_SEARCH_DELAY_MS = 300;
const MAX_CINEMAS = 3;

type Pop = "city" | null;

interface Option {
  href: string;
  title: string;
  sub?: string;
  /** Movies only: the w185 poster, or null when there is none (an empty frame). */
  thumb?: string | null;
}

/** What the dropdown shows; "none" keeps it closed. */
type PanelMode = "none" | "loading" | "popular" | "results" | "empty";

const MAX_POPULAR = 5;

// Skips items hidden by the breakpoint rules.
const visible = (el: Element) => el.checkVisibility?.() ?? true;
const media = (q: string) => typeof matchMedia === "function" && matchMedia(q).matches;
/** The width from which search opens in place of the pill (globals.css, "Site nav"). */
const WIDE = "(min-width: 900px)";
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"; // --motion-ease

function Icon({ d, size = 15, fill }: { d: ReactNode; size?: number; fill?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ? "currentColor" : "none"}
      stroke={fill ? "none" : "currentColor"}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {d}
    </svg>
  );
}

const chevron = <path d="M6 9l6 6 6-6" />;
const glass = (
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="M21 21l-4.35-4.35" />
  </>
);
const ICONS: Record<string, ReactNode> = {
  movies: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4" />
    </>
  ),
  cinemas: (
    <>
      <path d="M4 20V9l8-5 8 5v11" />
      <path d="M2 20h20M9 20v-5h6v5" />
    </>
  ),
};

export function SiteNav() {
  const pathname = usePathname();
  const router = useRouter();
  const loc = useLocation();
  const id = useId();

  // The home page is "All cities"; a city page is its city; a page with a scope (a movie's
  // showtimes, Search, Near me) names the city its content shows; elsewhere, the chosen city
  // (or none: all cities). design.md §G.2.
  const scope = usePageScope();
  const pageCity = CITIES.find((c) => pathname === `/${c.slug}`);
  const city =
    pathname === "/"
      ? null
      : (pageCity ?? (scope ? (CITIES.find((c) => c.slug === scope.city) ?? null) : loc.city));
  const slug = city?.slug ?? null;
  const place = city?.name ?? ALL_CITIES;
  // Movies is the full list (`/movies`, owner 2026-12-17); the home and city pages, reached
  // by the name or the city menu, light no tab.
  const current =
    pathname === "/movies" || pathname.startsWith("/movies/")
      ? "movies"
      : pathname === "/cinemas" || pathname.startsWith("/cinemas/")
        ? "cinemas"
        : pathname === "/search"
          ? "search"
          : null;
  const tabs = [
    { key: "movies", label: "Movies", href: city ? `/movies?city=${city.slug}` : "/movies" },
    { key: "cinemas", label: "Cinemas", href: city ? `/cinemas?city=${city.slug}` : "/cinemas" },
  ];

  /** The search field is open in the bar. */
  const [searching, setSearching] = useState(false);
  const [pop, setPop] = useState<Pop>(null);
  const [q, setQ] = useState("");
  const [panel, setPanel] = useState(true);
  const [active, setActive] = useState(-1);
  const engaged = searching;

  // A new page closes search and menus.
  const [page, setPage] = useState(pathname);
  if (page !== pathname) {
    setPage(pathname);
    setPop(null);
    setSearching(false);
    setQ("");
  }

  const input = useRef<HTMLInputElement>(null);
  const searchTab = useRef<HTMLAnchorElement>(null);
  const searchPill = useRef<HTMLAnchorElement>(null);
  const cityBtn = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  /** The running open or close animation, kept until the new layout is drawn. */
  const motion = useRef<Animation[]>([]);
  const closing = useRef(false);
  /** The Search link that opened search, to take focus back on close (none for `/`). */
  const opener = useRef<HTMLElement | null>(null);
  /**
   * Where focus goes once search has closed (the link is hidden until then): a link, or
   * "shown" for whichever Search link is on screen in the closed layout.
   */
  const refocus = useRef<HTMLElement | "shown" | null>(null);
  /** Keys typed after `/` before the search box has focus, handed to it. */
  const typeAhead = useRef<string | null>(null);

  const openSearch = () => {
    setPop(null);
    setPanel(true);
    if (searching) {
      input.current?.focus();
      return;
    }
    typeAhead.current ??= "";
    // On the results page the box opens with that page's query in it, to change it.
    if (pathname === "/search") setQ(new URLSearchParams(window.location.search).get("q") ?? "");
    setSearching(true);
  };

  /**
   * Closes search; `focus` returns focus to the Search link that opened it (or the one on
   * screen). On a wide screen the field first shrinks back into the pill.
   */
  const closeSearch = (focus = true) => {
    if (closing.current) return;
    const back = focus ? (opener.current ?? "shown") : null;
    opener.current = null;
    setPanel(false);
    setActive(-1);
    const finish = () => {
      closing.current = false;
      refocus.current = back;
      setSearching(false);
      setQ("");
    };
    const anims = bar.current ? slide(bar.current, false) : [];
    if (anims.length === 0) return finish();
    closing.current = true;
    motion.current = anims;
    void Promise.all(anims.map((a) => a.finished)).then(finish, finish);
  };

  // At the very top of the page the bar is see-through (globals.css, `data-top`); once the page
  // moves it takes its surface back. Set on the element, not through state: a scroll never
  // re-renders the nav.
  useLayoutEffect(() => {
    const el = header.current;
    if (!el) return;
    const sync = () => {
      if (window.scrollY <= 4) el.setAttribute("data-top", "");
      else el.removeAttribute("data-top");
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, []);

  // The search box takes focus once it is drawn, with any keys typed meanwhile; on close,
  // the Search link that opened it gets focus back.
  useLayoutEffect(() => {
    for (const a of motion.current) a.cancel();
    motion.current = [];
    if (!searching) {
      closing.current = false;
      const back = refocus.current;
      refocus.current = null;
      (back === "shown"
        ? [searchPill.current, searchTab.current].find((el) => el && visible(el))
        : back
      )?.focus();
      return;
    }
    if (bar.current) motion.current = slide(bar.current, true);
    const keys = typeAhead.current;
    typeAhead.current = null;
    if (keys) setQ((v) => v + keys);
    input.current?.focus();
  }, [searching]);

  // `/` opens search from anywhere except a text field or an open dialog.
  const slash = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    slash.current = openSearch;
  });
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      if (typeAhead.current !== null && (e.key.length === 1 || e.key === "Backspace")) {
        e.preventDefault();
        typeAhead.current =
          e.key === "Backspace" ? typeAhead.current.slice(0, -1) : typeAhead.current + e.key;
        return;
      }
      if (e.key !== "/") return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("input, textarea, select, [contenteditable]")) return;
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      slash.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // A click outside closes the open menu, and collapses search back into the pill.
  useEffect(() => {
    if (!pop && !engaged) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element;
      if (pop && !t.closest(`[data-pop="${pop}"]`)) setPop(null);
      if (engaged && !t.closest(".nav-search, .nav-search-link")) closeSearch(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  });

  // Opening a menu moves focus into it: the selected item, else the first.
  useEffect(() => {
    if (!pop) return;
    const menu = document.getElementById(`${id}-${pop}`);
    const items = menu ? menuItems(menu) : [];
    (items.find((el) => el.getAttribute("aria-selected") === "true") ?? items[0])?.focus();
  }, [pop, id]);

  const togglePop = (p: Exclude<Pop, null>) => setPop((cur) => (cur === p ? null : p));
  const closePop = (focus: boolean) => {
    setPop(null);
    if (focus) cityBtn.current?.focus();
  };

  const onMenuKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closePop(true);
      return;
    }
    const items = menuItems(e.currentTarget);
    const i = items.indexOf(document.activeElement as HTMLElement);
    const to =
      e.key === "ArrowDown"
        ? (i + 1) % items.length
        : e.key === "ArrowUp"
          ? (i - 1 + items.length) % items.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? items.length - 1
              : -1;
    if (to < 0 || items.length === 0) return;
    e.preventDefault();
    items[to]?.focus();
  };

  const onTriggerKey = (p: Exclude<Pop, null>) => (e: KeyboardEvent) => {
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && pop !== p) {
      e.preventDefault();
      setPop(p);
    }
  };

  /**
   * After a city is chosen (`null`: all cities): a page with a scope changes in place; any
   * other page goes to that city's page, or the all-cities home.
   */
  const go = (to: string | null) => {
    setPop(null);
    // Focus leaves the closing menu first; a scope's handler may move it on (to its heading).
    cityBtn.current?.focus();
    if (scope) {
      scope.onChoose(to);
      return;
    }
    const href = to ? `/${to}` : "/";
    if (pathname !== href) router.push(href);
  };

  // Other parts of the page open this menu instead of drawing a city list of their own.
  useCityMenuOpener(() => {
    if (searching) closeSearch(false);
    setPop("city");
  });

  // Search results: the city's lists, loaded once search opens.
  const moviesQ = useSearchableMovies(slug, engaged);
  const cinemasQ = useQuery({
    queryKey: ["cinemas", slug],
    queryFn: () => browserGet<Cinema[]>(`cinemas${cityParam(slug, "?")}`),
    enabled: engaged,
  });
  const ready = searchable(q);
  // The city the dropdown searched goes along, so the results page searches it too.
  const allHref = `/search?q=${encodeURIComponent(normalizeQuery(q))}${cityParam(slug)}`;
  const toOption = (m: Pick<Movie, "slug" | "title" | "year" | "genres" | "poster">): Option => ({
    href: `/movies/${m.slug}`,
    title: m.title,
    sub:
      [
        m.year,
        shownGenres(m.genres)
          .slice(0, 2)
          .map((g) => label("genre", g))
          .join(", "),
      ]
        .filter(Boolean)
        .join(" · ") || undefined,
    thumb: m.poster ? posterUrl(m.poster.key, 185) : null,
  });
  // Titles first, then movies whose genre matches ("hor" finds the horror films).
  const byTitle = (m: Movie) => wordPrefixMatch(m.title, q) || wordPrefixMatch(m.originalTitle, q);
  const byGenre = (m: Movie) =>
    shownGenres(m.genres).some((g) => wordPrefixMatch(label("genre", g), q));
  const localMovies: Option[] = ready
    ? [
        ...moviesQ.movies.filter(byTitle),
        ...moviesQ.movies.filter((m) => !byTitle(m) && byGenre(m)),
      ]
        .slice(0, MAX_MOVIES)
        .map(toOption)
    : [];
  // No movie showing today or tomorrow matches: after a pause in typing, ask the API, which
  // also finds movies with shows on later days (one request per settled query, edge-cached).
  const term = normalizeQuery(q);
  const [settled, setSettled] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSettled(term), API_SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [term]);
  const askApi =
    engaged && ready && !moviesQ.isPending && localMovies.length === 0 && settled === term;
  const apiQ = useQuery({
    queryKey: ["search", term, slug],
    queryFn: () =>
      browserGet<{ movies: Movie[]; cinemas: Cinema[] }>(
        `search?q=${encodeURIComponent(term)}${cityParam(slug)}`,
      ),
    enabled: askApi,
    staleTime: 5 * 60 * 1000,
  });
  const movies: Option[] =
    localMovies.length > 0 || !askApi
      ? localMovies
      : (apiQ.data?.data.movies ?? []).slice(0, MAX_MOVIES).map(toOption);
  const cinemas: Option[] = ready
    ? (cinemasQ.data?.data ?? [])
        .filter((c) => wordPrefixMatch(c.name, q))
        .slice(0, MAX_CINEMAS)
        .map((c) => ({ href: `/cinemas/${c.id}`, title: c.name, sub: c.address }))
    : [];
  const loading =
    moviesQ.isPending ||
    cinemasQ.isPending ||
    (localMovies.length === 0 && (settled !== term || (askApi && apiQ.isPending)));
  // An empty box: the movies on at the most cinemas.
  const popular: Option[] = ready
    ? []
    : [...moviesQ.movies]
        .sort((a, b) => b.cinemaIds.length - a.cinemaIds.length)
        .slice(0, MAX_POPULAR)
        .map(toOption);
  const found = movies.length + cinemas.length > 0;
  const mode: PanelMode = !ready
    ? moviesQ.isPending
      ? "loading"
      : popular.length > 0
        ? "popular"
        : "none"
    : found
      ? "results"
      : loading
        ? "loading"
        : "empty";
  const showPanel = engaged && panel && mode !== "none";
  const options: Option[] =
    mode === "popular"
      ? popular
      : mode === "results"
        ? [...movies, ...cinemas, { href: allHref, title: "See all results" }]
        : [];
  // "Nothing matches": the day's two biggest genres and a cinema chain, to try instead.
  const suggestions = (() => {
    const count = new Map<string, number>();
    for (const m of moviesQ.movies)
      for (const g of shownGenres(m.genres)) count.set(g, (count.get(g) ?? 0) + 1);
    const genres = [...count.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 2)
      .map(([g]) => label("genre", g));
    const chain = cinemasQ.data?.data[0]?.name.split(" ")[0];
    return [...new Set([...genres, ...(chain ? [chain] : [])])].filter(
      (s) => s.toLowerCase() !== term,
    );
  })();
  const suggest = (s: string) => {
    setQ(s);
    setActive(-1);
    setPanel(true);
    input.current?.focus();
  };

  // The dropdown's height follows its content (the states differ in size), eased in CSS.
  // Shown again after being closed, it takes its height at once.
  const sizer = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = sizer.current;
    const inner = body.current;
    if (!showPanel || !box || !inner) return;
    const fit = (instant: boolean) => {
      if (instant) box.style.transition = "none";
      box.style.height = `${inner.offsetHeight}px`;
      if (instant) {
        void box.offsetHeight;
        box.style.transition = "";
      }
    };
    fit(true);
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => fit(false));
    watch.observe(inner);
    return () => watch.disconnect();
  }, [showPanel]);
  const optId = (i: number) => `${id}-opt-${i}`;

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closeSearch();
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && showPanel && options.length > 0) {
      e.preventDefault();
      const n = options.length;
      setActive((a) => (e.key === "ArrowDown" ? (a + 1) % n : (a - 1 + n) % n));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = showPanel && active >= 0 ? options[active] : null;
      const href = chosen ? chosen.href : ready ? allHref : null;
      if (!href) return;
      router.push(href);
      if (href === allHref) toResults();
    }
  };

  /**
   * Going to the results page closes search; on that page the path stays the same, so the
   * "new page" reset above doesn't. The page moves focus to its heading.
   */
  const toResults = () => {
    if (pathname === "/search") closeSearch(false);
  };

  /** The Search links open the field in place (on /search too, with the page's query). */
  const onSearchLink = (e: MouseEvent) => {
    e.preventDefault();
    opener.current = e.currentTarget as HTMLElement;
    openSearch();
  };

  const option = (o: Option, i: number) => (
    <Link
      key={o.href}
      id={optId(i)}
      href={o.href}
      role="option"
      aria-selected={i === active}
      className={o.thumb === undefined ? "nav-item" : "nav-item nav-item-movie"}
      tabIndex={-1}
      onClick={o.href === allHref ? toResults : undefined}
    >
      {o.thumb === undefined ? null : (
        <span className="nav-thumb" aria-hidden="true">
          {o.thumb ? (
            // eslint-disable-next-line @next/next/no-img-element -- plan §11.3: never next/image
            <img src={o.thumb} alt="" width={185} height={278} loading="lazy" decoding="async" />
          ) : null}
        </span>
      )}
      <span className="nav-item-text">
        <span className="nav-title">{o.title}</span>
        {o.sub ? <span className="nav-sub">{o.sub}</span> : null}
      </span>
    </Link>
  );

  const geoNote =
    loc.status === "locating"
      ? "Finding your location…"
      : loc.status === "denied"
        ? "Location permission was denied. Choose a city from the list."
        : loc.status === "timeout"
          ? "Finding your location took too long. Choose a city from the list."
          : loc.status === "unavailable"
            ? "Your location isn't available on this device. Choose a city from the list."
            : "";

  return (
    <>
      <header
        ref={header}
        className="site-header"
        data-top=""
        data-search={searching ? "" : undefined}
      >
        <div ref={bar} className="site-bar">
          <Link href="/" className="site-brand" translate="no" aria-label={`${SITE_NAME}, home`}>
            {/* The logo goes here once there is one (brand is temporary). */}
            <span className="nav-wordmark">{SITE_NAME}</span>
          </Link>

          <div className="nav-zone">
            <nav aria-label="Primary" className="nav-tabs">
              {tabs.map((t) => (
                <Link
                  key={t.key}
                  href={t.href}
                  className="nav-pill"
                  aria-current={current === t.key ? "page" : undefined}
                >
                  {t.label}
                </Link>
              ))}
            </nav>

            <Link
              ref={searchPill}
              href="/search"
              className="nav-btn nav-search-link nav-search-pill"
              aria-label="Search"
              aria-current={current === "search" ? "page" : undefined}
              aria-expanded={searching}
              title="Search (/)"
              onClick={onSearchLink}
            >
              <Icon d={glass} />
              <span aria-hidden="true">Search</span>
              <kbd className="nav-kbd" aria-hidden="true">
                /
              </kbd>
            </Link>

            <div
              className="nav-search"
              inert={!searching}
              onBlur={(e) => {
                const to = e.relatedTarget as Node | null;
                if (to && !e.currentTarget.contains(to) && media(WIDE)) closeSearch(false);
              }}
            >
              <form
                role="search"
                action="/search"
                className="nav-field"
                onSubmit={(e) => e.preventDefault()}
              >
                <button
                  type="button"
                  className="nav-btn nav-icon nav-back"
                  aria-label="Close search"
                  onClick={() => closeSearch()}
                >
                  <Icon d={<path d="M15 18l-6-6 6-6" />} size={18} />
                </button>
                <span className="nav-field-icon nav-chevron">
                  <Icon d={glass} />
                </span>
                <input
                  ref={input}
                  type="search"
                  name="q"
                  role="combobox"
                  aria-label="Search movies or cinemas"
                  placeholder="Movies, genres or cinemas"
                  autoComplete="off"
                  spellCheck={false}
                  aria-autocomplete="list"
                  aria-expanded={showPanel}
                  aria-controls={`${id}-results`}
                  aria-activedescendant={showPanel && active >= 0 ? optId(active) : undefined}
                  value={q}
                  onFocus={() => setPanel(true)}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPanel(true);
                    setActive(-1);
                  }}
                  onKeyDown={onSearchKey}
                />
                <button
                  type="button"
                  className="nav-btn nav-icon nav-close"
                  aria-label={q ? "Clear search" : "Close search"}
                  onClick={() => {
                    if (!q) return closeSearch();
                    setQ("");
                    input.current?.focus();
                  }}
                >
                  <Icon d={<path d="M18 6L6 18M6 6l12 12" />} size={14} />
                </button>
              </form>
              <div className="nav-pop nav-results" hidden={!showPanel}>
                <div ref={sizer} className="nav-results-sizer">
                  <div ref={body} className="nav-results-body">
                    <div key={mode} className="nav-results-view">
                      {mode === "loading" ? (
                        <p className="nav-note" role="status">
                          Searching {city ? city.name : "all cities"}…
                        </p>
                      ) : null}
                      {mode === "empty" ? (
                        <div className="nav-empty">
                          <span className="nav-empty-icon">
                            <Icon d={glass} size={20} />
                          </span>
                          <div role="status">
                            <p className="nav-empty-title">
                              Nothing matches &ldquo;{q.trim()}&rdquo;
                            </p>
                            <p className="nav-empty-help">
                              Check the spelling, or try a genre or a cinema.
                            </p>
                          </div>
                          {suggestions.length > 0 ? (
                            <div className="nav-suggest" aria-label="Suggestions" role="group">
                              {suggestions.map((s) => (
                                <button
                                  key={s}
                                  type="button"
                                  className="chip"
                                  onClick={() => suggest(s)}
                                >
                                  {s}
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                      <div
                        id={`${id}-results`}
                        role="listbox"
                        aria-label="Search results"
                        className="nav-listbox"
                        hidden={options.length === 0}
                      >
                        {mode === "popular" ? (
                          <div role="group" aria-labelledby={`${id}-gp`}>
                            <p id={`${id}-gp`} className="nav-group">
                              Popular in {city ? city.name : "all cities"}
                            </p>
                            {popular.map((o, i) => option(o, i))}
                          </div>
                        ) : null}
                        {mode === "results" && movies.length > 0 ? (
                          <div role="group" aria-labelledby={`${id}-gm`}>
                            <p id={`${id}-gm`} className="nav-group">
                              Movies
                            </p>
                            {movies.map((o, i) => option(o, i))}
                          </div>
                        ) : null}
                        {mode === "results" && cinemas.length > 0 ? (
                          <div role="group" aria-labelledby={`${id}-gc`}>
                            <p id={`${id}-gc`} className="nav-group">
                              Cinemas
                            </p>
                            {cinemas.map((o, i) => option(o, movies.length + i))}
                          </div>
                        ) : null}
                        {mode === "results" ? (
                          <>
                            <div className="nav-divider" aria-hidden="true" />
                            {option(options[options.length - 1]!, options.length - 1)}
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="nav-end flex items-center gap-1">
            <div className="nav-popwrap" data-pop="city" onKeyDown={onTriggerKey("city")}>
              <button
                ref={cityBtn}
                type="button"
                className="nav-btn"
                aria-label={`City: ${place}`}
                aria-haspopup="listbox"
                aria-expanded={pop === "city"}
                aria-controls={`${id}-city`}
                onClick={() => togglePop("city")}
              >
                <Icon
                  d={
                    <>
                      <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10z" />
                      <circle cx="12" cy="11" r="2" />
                    </>
                  }
                  size={14}
                />
                <span className="nav-city-name">{place}</span>
                <span className="nav-chevron">
                  <Icon d={chevron} size={12} />
                </span>
              </button>
              <div
                id={`${id}-city`}
                role="listbox"
                aria-label="Choose a city"
                className="nav-pop"
                hidden={pop !== "city"}
                onKeyDown={onMenuKey}
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="nav-item"
                  onClick={() => loc.requestLocation((slug) => go(slug))}
                >
                  Use my location
                </button>
                <p className="nav-note" aria-live="polite" hidden={!geoNote}>
                  {geoNote}
                </p>
                <div className="nav-divider" aria-hidden="true" />
                <button
                  type="button"
                  role="option"
                  aria-selected={city === null}
                  className="nav-item"
                  onClick={() => {
                    loc.forget(); // nothing chosen is "All cities"
                    go(null);
                  }}
                >
                  {ALL_CITIES}
                </button>
                {CITIES.map((c) => (
                  <button
                    key={c.slug}
                    type="button"
                    role="option"
                    aria-selected={c.slug === slug}
                    className="nav-item"
                    onClick={() => {
                      loc.pickCity(c.slug);
                      go(c.slug);
                    }}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </header>

      <nav aria-label="Sections" className="tabbar">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            className="nav-pill"
            aria-current={current === t.key ? "page" : undefined}
          >
            <Icon d={ICONS[t.key]} size={20} />
            {t.label}
          </Link>
        ))}
        <Link
          href="/search"
          className="nav-pill nav-search-link"
          aria-current={current === "search" ? "page" : undefined}
          onClick={onSearchLink}
          ref={searchTab}
        >
          <Icon d={glass} size={20} />
          Search
        </Link>
      </nav>
    </>
  );
}

/**
 * Search opening (or closing) on a wide screen: the field sits where the "Search" pill was, at
 * the right of the bar, and is wider, so it grows leftwards out of the pill. Nothing else in
 * the bar moves. Closing plays the same frames backwards. Clip-path and opacity only; nothing
 * under 900px or with reduced motion.
 */
function slide(h: HTMLElement, opening: boolean): Animation[] {
  const search = h.querySelector<HTMLElement>(".nav-search");
  const field = h.querySelector<HTMLElement>(".nav-field");
  if (!search || !field || typeof h.animate !== "function") return [];
  if (!media(WIDE) || media("(prefers-reduced-motion: reduce)")) return [];
  const pill = parseFloat(getComputedStyle(h).getPropertyValue("--nav-search-w")) || 132;
  const d = Math.max(0, search.offsetWidth - pill);
  if (d === 0) return [];
  const timing: KeyframeAnimationOptions = {
    duration: opening ? 280 : 200,
    easing: opening ? EASE : "ease-out",
    // Close: the end is held until the closed layout is drawn.
    fill: opening ? "backwards" : "forwards",
  };
  const pair = <T,>(closed: T, open: T) => (opening ? [closed, open] : [open, closed]);
  const clip = (x: number) => ({ clipPath: `inset(0 0 0 ${x}px round 999px)` });
  return [
    field.animate(pair(clip(d), clip(0)), timing),
    ...Array.from(field.children).map((el) =>
      el.animate(pair({ opacity: 0 }, { opacity: 1 }), {
        ...timing,
        duration: opening ? 200 : 120,
        delay: opening ? 80 : 0,
      }),
    ),
  ];
}

function menuItems(menu: Element): HTMLElement[] {
  return Array.from(
    menu.querySelectorAll<HTMLElement>('[role="option"], [role="menuitem"]'),
  ).filter(visible);
}

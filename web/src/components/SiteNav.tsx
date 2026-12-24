"use client";

import { fill, rich } from "../messages/format";
import { useQuery } from "@tanstack/react-query";
import { LanguageSwitch } from "./LanguageSwitch";
import { Link } from "./LocaleLink";
import { usePathname, useRouter } from "../features/locale/navigation";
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
import { localPath } from "../lib/locale";
import { useLocale, useMessages } from "../features/locale/LocaleProvider";
import { posterUrl } from "../lib/images";
import { browserGet } from "../lib/api";
import { CITIES, cityParam } from "../lib/cities";
import { SITE_NAME } from "../lib/site";
import type { Cinema, Movie } from "../lib/types";

/**
 * The site nav (design.md §0.6, M22; owner, 2026-12-23). One nav with two looks, both in
 * globals.css ("Site nav"):
 * - At the top of a page, from 761px, it is in the same place and colours on every page (owner,
 *   2026-12-24) and scrolls away with it: the name and tabs in a light pill, Search and the city
 *   at the other end. On the home and city pages (`data-home`) both sit in notches cut out of the
 *   hero card's top corners. On a phone it has no surface.
 * - Once the page has moved (no `data-top`) it is a floating olive bar that stays on screen, so
 *   the tabs, Search and the city are always one tap away.
 *
 * - From 900px: the mark and name and the tabs (Home, Movies, Cinemas; the current one is a
 *   filled pill) on the left; Search and the city picker on the right. The field opens over the
 *   Search button without moving the tabs.
 * - Under 900px: the bar holds the name, search and the city, and a tab bar along the bottom of the
 *   screen holds Home, Movies and Cinemas. Search opens over the whole top bar, with a Back
 *   button.
 * - About, Privacy, Status and Contact are in the footer only (design.md §0.6: no More menu).
 *   Near me is part of Cinemas: "Use my location" is in the city menu and on /cinemas.
 *
 * Search makes no request per keystroke (plan P3-09): it filters the city's movie and cinema
 * lists (the same cached requests as /search), loaded when search starts, by title and by
 * genre; when nothing showing today or tomorrow matches, it asks the search API once typing
 * pauses. The dropdown shows popular movies while the box is empty, grouped
 * matches with small poster thumbnails (w185) and cinema addresses, and "Nothing matches"
 * with suggestions that fill the box. Enter goes to /search?q=, the page with every match (on that page the box opens
 * with its query). `/` opens it from anywhere but a text field. Without
 * JavaScript the links work and the Search link goes to the /search page.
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
/** The width from which the bar at the top of a page scrolls away with it. */
const SCROLLS_AWAY = "(min-width: 761px)";
/** How far the page scrolls before the floating bar: there, until that bar has left. */
const FLOAT_AFTER = 24;
const FLOAT_AFTER_WIDE = 88;

function Icon({ d, size = 15, flip }: { d: ReactNode; size?: number; flip?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={flip ? "flip-rtl" : undefined}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {d}
    </svg>
  );
}

const glass = (
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="M21 21l-4.35-4.35" />
  </>
);
const ICONS: Record<string, ReactNode> = {
  home: <path d="M3 10l9-8 9 8v11h-7v-7h-4v7H3z" />,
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

export function SiteNav({ languages = false }: { languages?: boolean }) {
  const locale = useLocale();
  const msg = useMessages();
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
  const home = pathname === "/" || pageCity !== undefined;
  const cityName = (c: { slug: string; name: string }) => msg.cities[c.slug] ?? c.name;
  const slug = city?.slug ?? null;
  const place = city ? cityName(city) : msg.allCities;
  const current =
    pathname === "/movies" || pathname.startsWith("/movies/")
      ? "movies"
      : pathname === "/cinemas" || pathname.startsWith("/cinemas/")
        ? "cinemas"
        : pathname === "/search"
          ? "search"
          : pathname === "/"
            ? "home"
            : null;
  const tabs = [
    { key: "home", label: msg.nav.homeTab, href: "/" },
    { key: "movies", label: msg.movies, href: city ? `/movies?city=${city.slug}` : "/movies" },
    { key: "cinemas", label: msg.cinemas, href: city ? `/cinemas?city=${city.slug}` : "/cinemas" },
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
  const searchPill = useRef<HTMLAnchorElement>(null);
  const cityBtn = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const refocus = useRef(false);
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

  // CSS handles the reveal. Keyboard focus and input never wait for an animation.
  const closeSearch = (focus = true) => {
    refocus.current = focus;
    setPanel(false);
    setActive(-1);
    setSearching(false);
    setQ("");
  };

  // At the top of the page the nav has no surface (globals.css, `data-top`); once the page has
  // moved it is the floating bar. Set on the element, not through state: a scroll never
  // re-renders the nav.
  useLayoutEffect(() => {
    const el = header.current;
    if (!el) return;
    const sync = () => {
      const after = media(SCROLLS_AWAY) ? FLOAT_AFTER_WIDE : FLOAT_AFTER;
      el.toggleAttribute("data-top", window.scrollY <= after);
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, []);

  // The search box takes focus once it is drawn, with any keys typed meanwhile; on close,
  // the Search link that opened it gets focus back.
  useLayoutEffect(() => {
    if (!searching) {
      if (refocus.current) searchPill.current?.focus();
      refocus.current = false;
      return;
    }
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
          .map((g) => label("genre", g, msg))
          .join(msg.listComma),
      ]
        .filter(Boolean)
        .join(" · ") || undefined,
    thumb: m.poster ? posterUrl(m.poster.key, 185) : null,
  });
  // Titles first, then movies whose genre matches ("hor" finds the horror films).
  const byTitle = (m: Movie) => wordPrefixMatch(m.title, q) || wordPrefixMatch(m.originalTitle, q);
  const byGenre = (m: Movie) =>
    shownGenres(m.genres).some((g) => wordPrefixMatch(label("genre", g, msg), q));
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
        .filter(
          (c) =>
            wordPrefixMatch(c.name, q) ||
            (locale === "ur" && wordPrefixMatch(msg.cities[c.city], q)),
        )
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
        ? [...movies, ...cinemas, { href: allHref, title: msg.nav.seeAll }]
        : [];
  // "Nothing matches": the day's two biggest genres and a cinema chain, to try instead.
  const suggestions = (() => {
    const count = new Map<string, number>();
    for (const m of moviesQ.movies)
      for (const g of shownGenres(m.genres)) count.set(g, (count.get(g) ?? 0) + 1);
    const genres = [...count.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 2)
      .map(([g]) => label("genre", g, msg));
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

  /** The Search link opens the field in place (on /search too, with the page's query). */
  const onSearchLink = (e: MouseEvent) => {
    e.preventDefault();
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
        <span className="nav-title">
          <bdi>{o.title}</bdi>
        </span>
        {o.sub ? <span className="nav-sub">{o.sub}</span> : null}
      </span>
    </Link>
  );

  const geoNote =
    loc.status === "locating"
      ? msg.location.finding
      : loc.status === "denied"
        ? `${msg.location.denied} ${msg.location.pickList}`
        : loc.status === "timeout"
          ? `${msg.location.timeout} ${msg.location.pickList}`
          : loc.status === "unavailable"
            ? `${msg.location.missing} ${msg.location.pickList}`
            : "";

  return (
    <>
      <header
        ref={header}
        className="site-header"
        data-home={home ? "" : undefined}
        data-top=""
        data-search={searching ? "" : undefined}
      >
        <div className="site-bar">
          <div className="nav-main">
            <Link
              href="/"
              className="site-brand"
              translate="no"
              aria-label={fill(msg.nav.home, { site: SITE_NAME })}
            >
              {/* A stand-in until there is a logo (brand is temporary). */}
              <span className="nav-mark" aria-hidden="true" />
              <span className="nav-wordmark">{SITE_NAME}</span>
            </Link>

            <nav aria-label={msg.nav.primary} className="nav-tabs">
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
          </div>

          <div className="nav-tools">
            <div className="nav-finder">
              <Link
                ref={searchPill}
                inert={searching}
                href="/search"
                className="nav-btn nav-search-link nav-search-pill"
                aria-label={msg.nav.search}
                aria-current={current === "search" ? "page" : undefined}
                aria-expanded={searching}
                title={msg.nav.searchTitle}
                onClick={onSearchLink}
              >
                <Icon d={glass} />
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
                  action={localPath(locale, "/search")}
                  className="nav-field"
                  onSubmit={(e) => e.preventDefault()}
                >
                  <button
                    type="button"
                    className="nav-btn nav-icon nav-back"
                    aria-label={msg.nav.closeSearch}
                    onClick={() => closeSearch()}
                  >
                    <Icon d={<path d="M15 18l-6-6 6-6" />} size={18} flip />
                  </button>
                  <span className="nav-field-icon nav-chevron">
                    <Icon d={glass} />
                  </span>
                  <input
                    ref={input}
                    type="search"
                    name="q"
                    role="combobox"
                    aria-label={msg.nav.searchLabel}
                    placeholder={msg.nav.placeholder}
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
                    aria-label={q ? msg.nav.clearSearch : msg.nav.closeSearch}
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
                  <div className="nav-results-view">
                    {mode === "loading" ? (
                      <p className="nav-note" role="status">
                        {city
                          ? fill(msg.nav.searching, { city: cityName(city) })
                          : msg.nav.searchingAll}
                      </p>
                    ) : null}
                    {mode === "empty" ? (
                      <div className="nav-empty">
                        <span className="nav-empty-icon">
                          <Icon d={glass} size={20} />
                        </span>
                        <div role="status">
                          <p className="nav-empty-title">
                            {rich(msg.nav.nothing, { q: <bdi>{q.trim()}</bdi> })}
                          </p>
                          <p className="nav-empty-help">{msg.nav.help}</p>
                        </div>
                        {suggestions.length > 0 ? (
                          <div
                            className="nav-suggest"
                            aria-label={msg.nav.suggestions}
                            role="group"
                          >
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
                      aria-label={msg.nav.results}
                      className="nav-listbox"
                      hidden={options.length === 0}
                    >
                      {mode === "popular" ? (
                        <div role="group" aria-labelledby={`${id}-gp`}>
                          <p id={`${id}-gp`} className="nav-group">
                            {city
                              ? fill(msg.nav.popular, { city: cityName(city) })
                              : msg.nav.popularAll}
                          </p>
                          {popular.map((o, i) => option(o, i))}
                        </div>
                      ) : null}
                      {mode === "results" && movies.length > 0 ? (
                        <div role="group" aria-labelledby={`${id}-gm`}>
                          <p id={`${id}-gm`} className="nav-group">
                            {msg.movies}
                          </p>
                          {movies.map((o, i) => option(o, i))}
                        </div>
                      ) : null}
                      {mode === "results" && cinemas.length > 0 ? (
                        <div role="group" aria-labelledby={`${id}-gc`}>
                          <p id={`${id}-gc`} className="nav-group">
                            {msg.cinemas}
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

            <div className="nav-end">
              {languages ? <LanguageSwitch /> : null}
              <div className="nav-popwrap" data-pop="city" onKeyDown={onTriggerKey("city")}>
                <button
                  ref={cityBtn}
                  type="button"
                  className="nav-btn nav-city"
                  aria-label={fill(msg.nav.city, { city: place })}
                  aria-haspopup="listbox"
                  aria-expanded={pop === "city"}
                  aria-controls={`${id}-city`}
                  onClick={() => togglePop("city")}
                >
                  <span className="nav-city-name">{place}</span>
                  <span className="nav-city-pin">
                    <Icon
                      d={
                        <>
                          <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
                          <circle cx="12" cy="9.5" r="2.5" />
                        </>
                      }
                      size={18}
                    />
                  </span>
                </button>
                <div
                  id={`${id}-city`}
                  role="listbox"
                  aria-label={msg.nav.chooseCity}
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
                    {msg.location.use}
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
                    {msg.allCities}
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
                      {cityName(c)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <nav aria-label={msg.nav.sections} className="tabbar">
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
      </nav>
    </>
  );
}

function menuItems(menu: Element): HTMLElement[] {
  return Array.from(
    menu.querySelectorAll<HTMLElement>('[role="option"], [role="menuitem"]'),
  ).filter(visible);
}

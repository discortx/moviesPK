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
import { useLocation } from "../features/location/useLocation";
import { normalizeQuery, searchable, wordPrefixMatch } from "../features/search/match";
import { useSearchableMovies } from "../features/movies/useSearchableMovies";
import { browserGet } from "../lib/api";
import { ALL_CITIES, CITIES, cityParam } from "../lib/cities";
import { CONTACT_EMAIL, SITE_NAME } from "../lib/site";
import { CHOOSE_CITY_EVENT } from "./ChangeCity";
import type { Cinema, Movie } from "../lib/types";

/**
 * The site nav (figma-redesign-plan.md, PR 2 and 2b): a floating capsule that stays on screen.
 * It never collapses; only search opens and closes inside it.
 *
 * - From 900px: the name (`SITE_NAME`, a logo can go beside it later), the tabs (Movies,
 *   Cinemas, Near me), a "Search" pill, the city picker and More. Opening search widens the
 *   pill into the field and the capsule grows from both sides, pushing the items beside it
 *   outwards (`slide`, below); closing runs the same in reverse.
 * - Under 900px: the capsule holds the name, city and More, and a capsule tab bar at the
 *   bottom holds Movies, Cinemas, Near me and Search. Search grows over the whole top capsule,
 *   with a Back button.
 *
 * Search is text-only and makes no request per keystroke (plan P3-09): it filters the
 * city's movie and cinema lists (the same cached requests as /search), loaded when search
 * starts; when nothing showing today or tomorrow matches, it asks the search API once typing
 * pauses. Enter goes to /search?q=. `/` opens it from anywhere but a text field. Without
 * JavaScript the links work and both Search links go to the /search page.
 */

const MAX_MOVIES = 5;
/** Pause in typing before the nav asks the search API (only when nothing local matches). */
export const API_SEARCH_DELAY_MS = 300;
const MAX_CINEMAS = 3;

type Pop = "city" | "more" | null;

interface Option {
  href: string;
  title: string;
  sub?: string;
}

// Skips items hidden by the breakpoint rules.
const visible = (el: Element) => el.checkVisibility?.() ?? true;
const media = (q: string) => typeof matchMedia === "function" && matchMedia(q).matches;
/** The width from which search opens inside a wider capsule (globals.css, "Site nav"). */
const WIDE = "(min-width: 900px)";
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"; // --motion-ease
const EASE_IN_OUT = "cubic-bezier(0.65, 0, 0.35, 1)"; // --motion-ease-in-out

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
  near: (
    <>
      <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10z" />
      <circle cx="12" cy="11" r="2" />
    </>
  ),
};

export function SiteNav() {
  const pathname = usePathname();
  const router = useRouter();
  const loc = useLocation();
  const id = useId();

  // The home page is "All cities"; a city page is its city; elsewhere, the chosen city (or
  // none: all cities).
  const pageCity = CITIES.find((c) => pathname === `/${c.slug}`);
  const city = pathname === "/" ? null : (pageCity ?? loc.city);
  const slug = city?.slug ?? null;
  const place = city?.name ?? ALL_CITIES;
  const base = city ? `/${city.slug}` : "/";
  const current =
    pathname === "/" || pageCity || pathname.startsWith("/movies/")
      ? "movies"
      : pathname.startsWith("/cinemas/")
        ? "cinemas"
        : pathname === "/near-me"
          ? "near"
          : pathname === "/search"
            ? "search"
            : null;
  const tabs = [
    { key: "movies", label: "Movies", href: base },
    { key: "cinemas", label: "Cinemas", href: `${base}#cinemas` },
    { key: "near", label: "Near me", href: "/near-me" },
  ];

  /** The search field is open in the capsule. */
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
  const moreBtn = useRef<HTMLButtonElement>(null);
  const capsule = useRef<HTMLDivElement>(null);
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
    setSearching(true);
  };

  /**
   * Closes search; `focus` returns focus to the Search link that opened it (or the one on
   * screen). On a wide screen the capsule first narrows back around the pill.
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
    const anims = capsule.current ? slide(capsule.current, false) : [];
    if (anims.length === 0) return finish();
    closing.current = true;
    motion.current = anims;
    void Promise.all(anims.map((a) => a.finished)).then(finish, finish);
  };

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
    if (capsule.current) motion.current = slide(capsule.current, true);
    const keys = typeAhead.current;
    typeAhead.current = null;
    if (keys) setQ((v) => v + keys);
    input.current?.focus();
  }, [searching]);

  // `/` opens search from anywhere except a text field or an open dialog.
  const slash = useRef<() => void>(() => undefined);
  const chooseCity = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    slash.current = openSearch;
    // "Change city" on the page opens the city list.
    chooseCity.current = () => {
      setPop("city");
      cityBtn.current?.scrollIntoView?.({ block: "nearest" });
    };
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
    const onChoose = () => chooseCity.current();
    document.addEventListener("keydown", onKey);
    window.addEventListener(CHOOSE_CITY_EVENT, onChoose);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(CHOOSE_CITY_EVENT, onChoose);
    };
  }, []);

  // A click outside closes the open menu and hides the results; an empty search closes too.
  const empty = q === "";
  useEffect(() => {
    if (!pop && !engaged) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element;
      if (pop && !t.closest(`[data-pop="${pop}"]`)) setPop(null);
      if (engaged && !t.closest(".nav-search, .nav-search-link")) {
        setPanel(false);
        if (empty) closeSearch(false);
      }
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
    const was = pop;
    setPop(null);
    if (focus) (was === "city" ? cityBtn : moreBtn).current?.focus();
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

  /** Goes to a city's page, or (`null`) the all-cities home. */
  const go = (to: string | null) => {
    setPop(null);
    cityBtn.current?.focus();
    const href = to ? `/${to}` : "/";
    if (pathname !== href) router.push(href);
  };

  // Search results: the city's lists, loaded once search opens.
  const moviesQ = useSearchableMovies(slug, engaged);
  const cinemasQ = useQuery({
    queryKey: ["cinemas", slug],
    queryFn: () => browserGet<Cinema[]>(`cinemas${cityParam(slug, "?")}`),
    enabled: engaged,
  });
  const ready = searchable(q);
  const showPanel = engaged && panel && ready;
  const allHref = `/search?q=${encodeURIComponent(normalizeQuery(q))}`;
  const toOption = (m: Pick<Movie, "slug" | "title" | "year" | "rating">): Option => ({
    href: `/movies/${m.slug}`,
    title: m.title,
    sub: [m.year, m.rating.certification].filter(Boolean).join(", ") || undefined,
  });
  const localMovies: Option[] = ready
    ? moviesQ.movies
        .filter((m) => wordPrefixMatch(m.title, q) || wordPrefixMatch(m.originalTitle, q))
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
        .map((c) => ({
          href: `/cinemas/${c.id}`,
          title: c.name,
          sub: CITIES.find((x) => x.slug === c.city)?.name,
        }))
    : [];
  const options: Option[] = [...movies, ...cinemas, { href: allHref, title: "See all results" }];
  const loading =
    moviesQ.isPending ||
    cinemasQ.isPending ||
    (localMovies.length === 0 && (settled !== term || (askApi && apiQ.isPending)));
  const optId = (i: number) => `${id}-opt-${i}`;

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (showPanel) setPanel(false);
      else closeSearch();
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && showPanel) {
      e.preventDefault();
      const n = options.length;
      setActive((a) => (e.key === "ArrowDown" ? (a + 1) % n : (a - 1 + n) % n));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = showPanel && active >= 0 ? options[active] : null;
      if (chosen) router.push(chosen.href);
      else if (ready) router.push(allHref);
    }
  };

  /** The Search links open the field in place; on /search the page has its own box. */
  const onSearchLink = (e: MouseEvent) => {
    if (pathname === "/search") return;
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
      className="nav-item"
      tabIndex={-1}
    >
      <span>{o.title}</span>
      {o.sub ? <span className="nav-sub">{o.sub}</span> : null}
    </Link>
  );

  const geoNote =
    loc.status === "locating"
      ? "Finding your location…"
      : loc.status === "denied"
        ? "Location is blocked. Pick a city."
        : loc.status === "timeout" || loc.status === "unavailable"
          ? "Location not available. Pick a city."
          : "";

  return (
    <>
      <header className="site-header" data-search={searching ? "" : undefined}>
        <div ref={capsule} className="site-bar">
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

            <div className="nav-search" inert={!searching}>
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
                  placeholder="Search movies or cinemas"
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
              <div
                id={`${id}-results`}
                role="listbox"
                aria-label="Search results"
                className="nav-pop nav-results"
                hidden={!showPanel}
              >
                {loading ? (
                  <p className="nav-note" role="status">
                    Searching {city ? city.name : "all cities"}…
                  </p>
                ) : movies.length + cinemas.length === 0 ? (
                  <p className="nav-note" role="status">
                    No movies or cinemas {city ? `in ${city.name}` : "in any city"} match &ldquo;
                    {term}&rdquo;.
                  </p>
                ) : null}
                {movies.length > 0 ? (
                  <div role="group" aria-labelledby={`${id}-gm`}>
                    <p id={`${id}-gm`} className="nav-group">
                      Movies
                    </p>
                    {movies.map((o, i) => option(o, i))}
                  </div>
                ) : null}
                {cinemas.length > 0 ? (
                  <div role="group" aria-labelledby={`${id}-gc`}>
                    <p id={`${id}-gc`} className="nav-group">
                      Cinemas
                    </p>
                    {cinemas.map((o, i) => option(o, movies.length + i))}
                  </div>
                ) : null}
                <div className="nav-divider" role="separator" />
                {option(options[options.length - 1]!, options.length - 1)}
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
                <div className="nav-divider" role="separator" />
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

            <div className="nav-popwrap" data-pop="more" onKeyDown={onTriggerKey("more")}>
              <button
                ref={moreBtn}
                type="button"
                className="nav-btn nav-icon"
                aria-label="More"
                aria-haspopup="menu"
                aria-expanded={pop === "more"}
                aria-controls={`${id}-more`}
                onClick={() => togglePop("more")}
              >
                <Icon
                  d={
                    <>
                      <circle cx="5" cy="12" r="1.8" />
                      <circle cx="12" cy="12" r="1.8" />
                      <circle cx="19" cy="12" r="1.8" />
                    </>
                  }
                  size={16}
                  fill
                />
              </button>
              <div
                id={`${id}-more`}
                role="menu"
                aria-label="More"
                className="nav-pop"
                hidden={pop !== "more"}
                onKeyDown={onMenuKey}
                onClick={(e) => {
                  if ((e.target as Element).closest("a")) setPop(null);
                }}
              >
                <Link href="/about" role="menuitem" className="nav-item">
                  About
                </Link>
                <Link href="/privacy" role="menuitem" className="nav-item">
                  Privacy
                </Link>
                <Link href="/status" role="menuitem" className="nav-item">
                  Status
                </Link>
                <a href={`mailto:${CONTACT_EMAIL}`} role="menuitem" className="nav-item">
                  Contact
                </a>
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
 * Search opening (or closing) on a wide screen: the pill (`--nav-search-w`) becomes the field,
 * which is 2 × `d` wider, and the centred capsule grows by the same 2 × `d`. The capsule's
 * clip starts `d` in from each side while the items before the field start `d` to the right
 * and those after it `d` to the left, so each side grows outwards and nothing jumps. Closing
 * plays the same frames backwards on the open layout. Transform, opacity and clip-path only; nothing under 900px or with
 * reduced motion.
 */
function slide(h: HTMLElement, opening: boolean): Animation[] {
  const search = h.querySelector<HTMLElement>(".nav-search");
  const field = h.querySelector<HTMLElement>(".nav-field");
  if (!search || !field || typeof h.animate !== "function") return [];
  if (!media(WIDE) || media("(prefers-reduced-motion: reduce)")) return [];
  const pill = parseFloat(getComputedStyle(h).getPropertyValue("--nav-search-w")) || 132;
  const d = Math.max(0, (search.offsetWidth - pill) / 2);
  if (d === 0) return [];
  const timing: KeyframeAnimationOptions = {
    duration: opening ? 280 : 220,
    easing: opening ? EASE : EASE_IN_OUT,
    // Open: nothing is held afterwards, so no clip stays on the capsule (it would cut off
    // the results and menus). Close: the end is held until the closed layout is drawn.
    fill: opening ? "backwards" : "forwards",
  };
  const pair = <T,>(closed: T, open: T) => (opening ? [closed, open] : [open, closed]);
  const clip = (x: number) => ({ clipPath: `inset(0 ${x}px round 999px)` });
  const shift = (x: number) => ({ transform: x ? `translateX(${x}px)` : "none" });
  const before = Array.from(h.querySelectorAll<HTMLElement>(".site-brand, .nav-tabs"));
  const after = Array.from(h.querySelectorAll<HTMLElement>(".nav-end"));
  return [
    h.animate(pair(clip(d), clip(0)), timing),
    field.animate(pair(clip(d), clip(0)), timing),
    ...Array.from(field.children).map((el) =>
      el.animate(pair({ opacity: 0 }, { opacity: 1 }), {
        ...timing,
        duration: opening ? 200 : 120,
        delay: opening ? 80 : 0,
      }),
    ),
    ...before.map((el) => el.animate(pair(shift(d), shift(0)), timing)),
    ...after.map((el) => el.animate(pair(shift(-d), shift(0)), timing)),
  ];
}

function menuItems(menu: Element): HTMLElement[] {
  return Array.from(
    menu.querySelectorAll<HTMLElement>('[role="option"], [role="menuitem"]'),
  ).filter(visible);
}

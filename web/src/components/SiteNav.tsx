"use client";

import { fill, plural, rich } from "../messages/format";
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
  useSyncExternalStore,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useCityMenuOpener, usePageScope } from "../features/location/PageScope";
import { useLocation } from "../features/location/useLocation";
import { normalizeQuery, searchable, wordPrefixMatch } from "../features/search/match";
import { useBrowsableMovies, useSearchableMovies } from "../features/movies/useSearchableMovies";
import {
  applyFilters,
  asListed,
  filterGroups,
  filterOptions,
  filterParams,
  label,
  parseFilters,
  shownGenres,
  sortMovies,
  toggleFilter,
  type FilterKey,
} from "../features/movies/filters";
import { localPath } from "../lib/locale";
import { useLocale, useMessages } from "../features/locale/LocaleProvider";
import { posterUrl } from "../lib/images";
import { browserGet } from "../lib/api";
import { CITIES, cityParam } from "../lib/cities";
import { SITE_NAME } from "../lib/site";
import type { Cinema, Movie } from "../lib/types";
import { SearchFilters } from "./SearchFilters";
import { createBeam, createOpening, type Beam, type Opening } from "./navMotion";

/**
 * The site nav (design.md §0.6, M31; owner, 2026-12-26). One olive bar in the middle of the top
 * edge, the same on every page, always on screen. At the top of a page its upper corners are cut
 * off by the screen's edge; once the page has moved (`data-float`) it pops free of it and is a
 * whole capsule. Nothing of it lies on the hero's picture. Its look is in globals.css ("Site
 * nav"), what moves in navMotion.ts.
 *
 * - From 900px: the mark and name, the tabs (Home, Movies, Cinemas, Coming soon; a projector beam
 *   lights the current one and follows the pointer), Search, the language and the city.
 * - Under 900px: a menu button, the mark and name, and Search. The menu slides out from behind the
 *   bar with the same pages, the language and the city.
 * - Search opens in the bar and pushes the rest aside; under 900px it covers the whole bar.
 * - About, Privacy, Status and Contact are in the footer only (design.md §0.6: no More menu).
 *   Near me is part of Cinemas: "Use my location" is in the city menu and on /cinemas.
 *
 * Search makes no request per keystroke (plan P3-09): it filters the city's movie and cinema
 * lists (the same cached requests as /search), loaded when search starts, by title and by
 * genre; when nothing showing today or tomorrow matches, it asks the search API once typing
 * pauses. The dropdown shows popular movies while the box is empty, grouped
 * matches with small poster thumbnails (w185) and cinema addresses, and "Nothing matches"
 * with suggestions that fill the box. Enter goes to /search?q=, the page with every match (on that page the box opens
 * with its query). The field's Filters button opens Genre, Language and Format at the top of the dropdown
 * (M33): the movies below are the ones that match both the words and the filters, and both go
 * along to the next page. `/` opens it from anywhere but a text field. Without
 * JavaScript the links work and the Search link goes to the /search page.
 */

const MAX_MOVIES = 5;
/** Pause in typing before the nav asks the search API (only when nothing local matches). */
export const API_SEARCH_DELAY_MS = 300;
const MAX_CINEMAS = 3;
/** With filters on there are no cinemas in the list, and more room for movies. */
const MAX_FILTERED = 8;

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
/** The width from which the bar holds everything (globals.css, "Site nav"). */
const WIDE = "(min-width: 900px)";
/** Below it the language and the city are in the menu. */
const NARROW = "(max-width: 899px)";
/** How far the page scrolls before the bar pops free, and back: two limits, so it never flickers. */
const FLOAT_AFTER = 32;
const FLOAT_UNTIL = 8;

const onNarrow = (change: () => void) => {
  if (typeof matchMedia !== "function") return () => undefined;
  const m = matchMedia(NARROW);
  m.addEventListener("change", change);
  return () => m.removeEventListener("change", change);
};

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
  const cityName = (c: { slug: string; name: string }) => msg.cities[c.slug] ?? c.name;
  const slug = city?.slug ?? null;
  const place = city ? cityName(city) : msg.allCities;
  const current =
    pathname === "/movies" || pathname.startsWith("/movies/")
      ? "movies"
      : pathname === "/coming-soon"
        ? "soon"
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
    { key: "soon", label: msg.soon.title, href: "/coming-soon" },
  ];

  /** The search field is open in the bar. */
  const [searching, setSearching] = useState(false);
  const [pop, setPop] = useState<Pop>(null);
  /** The menu under 900px. */
  const [menu, setMenu] = useState(false);
  /** The server and the first render draw the wide bar; its CSS hides what a phone moves away. */
  const narrow = useSyncExternalStore(
    onNarrow,
    () => media(NARROW),
    () => false,
  );
  const [q, setQ] = useState("");
  const [panel, setPanel] = useState(true);
  const [active, setActive] = useState(-1);
  const engaged = searching;
  /** The search's filters, as in an address ("?genre=comedy%2Chorror"); each search starts anew. */
  const [chosen, setChosen] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterGroup, setFilterGroup] = useState<FilterKey | null>(null);

  // A new page closes search and menus.
  const [page, setPage] = useState(pathname);
  if (page !== pathname) {
    setPage(pathname);
    setPop(null);
    setMenu(false);
    setSearching(false);
  }

  const input = useRef<HTMLInputElement>(null);
  const searchPill = useRef<HTMLAnchorElement>(null);
  const cityBtn = useRef<HTMLButtonElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const tabRow = useRef<HTMLElement>(null);
  const beam = useRef<Beam | null>(null);
  const opening = useRef<Opening | null>(null);
  const refocus = useRef(false);
  /** Keys typed after `/` before the search box has focus, handed to it. */
  const typeAhead = useRef<string | null>(null);

  const openSearch = () => {
    setPop(null);
    setMenu(false);
    setPanel(true);
    if (searching) {
      input.current?.focus();
      return;
    }
    typeAhead.current ??= "";
    // On the results page the box opens with that page's query and filters in it, to change them.
    const now = new URLSearchParams(pathname === "/search" ? window.location.search : "");
    setQ(now.get("q") ?? "");
    setChosen(filterParams(now));
    setFiltersOpen(filterParams(now) !== "");
    setFilterGroup(null);
    setSearching(true);
  };

  // Keyboard focus and input never wait for an animation. The words stay until the field has
  // closed over them (`opening`, below).
  const closeSearch = (focus = true) => {
    refocus.current = focus;
    setPanel(false);
    setActive(-1);
    setSearching(false);
  };

  // Set on the element, not through state: a scroll never re-renders the nav.
  useLayoutEffect(() => {
    const el = header.current;
    if (!el) return;
    const sync = () =>
      el.toggleAttribute(
        "data-float",
        window.scrollY > (el.hasAttribute("data-float") ? FLOAT_UNTIL : FLOAT_AFTER),
      );
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, []);

  // The beam, and the bar opening up for Search.
  useLayoutEffect(() => {
    if (!header.current || !tabRow.current) return;
    beam.current = createBeam(tabRow.current);
    opening.current = createOpening(header.current, () => setQ(""));
    return () => beam.current?.stop();
  }, []);
  const lit = tabs.findIndex((t) => t.key === current);
  useLayoutEffect(() => beam.current?.rest(lit), [lit]);
  useLayoutEffect(() => opening.current?.slide(searching), [searching]);

  // Another width is another layout: search closes at once. Only the width: a phone's keyboard
  // changes the height.
  useEffect(() => {
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      if (!header.current?.hasAttribute("data-wide")) return;
      setSearching(false);
      opening.current?.settle();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // The search box takes focus once it is drawn, with any keys typed meanwhile; on close,
  // the Search link that opened it gets focus back.
  useLayoutEffect(() => {
    if (!searching) {
      if (refocus.current) searchPill.current?.focus({ preventScroll: true });
      refocus.current = false;
      return;
    }
    const keys = typeAhead.current;
    typeAhead.current = null;
    if (keys) setQ((v) => v + keys);
    input.current?.focus({ preventScroll: true });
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

  // A press outside closes whatever is open.
  useEffect(() => {
    if (!pop && !menu && !engaged) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element;
      if (pop && !t.closest(`[data-pop="${pop}"]`)) setPop(null);
      if (menu && !t.closest(".nav-menu, .nav-menu-btn")) setMenu(false);
      if (engaged && !t.closest(".nav-finder")) closeSearch(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  });
  // Escape closes the menu wherever the focus is (the city list inside it handles its own first).
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      setPop(null);
      setMenu(false);
      menuBtn.current?.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu]);

  // Opening the city list moves focus into it: the selected item, else the first. In the phone's
  // menu the list may still be sliding in, so the focus must not scroll to where it is now.
  useEffect(() => {
    if (!pop) return;
    const list = document.getElementById(`${id}-${pop}`);
    if (!list) return;
    const items = menuItems(list);
    const item = items.find((el) => el.getAttribute("aria-selected") === "true") ?? items[0];
    const panel = list.closest<HTMLElement>(".nav-menu-in");
    item?.focus({ preventScroll: panel !== null });
    if (panel) panel.scrollTop = list.offsetTop;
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
    setMenu(false);
    // Focus leaves the closing menu first; a scope's handler may move it on (to its heading).
    (narrow ? menuBtn : cityBtn).current?.focus({ preventScroll: true });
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
    setMenu(narrow);
    setPop("city");
  });

  // Search results: the city's lists, loaded once search opens.
  const moviesQ = useSearchableMovies(slug, engaged);
  const cinemasQ = useQuery({
    queryKey: ["cinemas", slug],
    queryFn: () => browserGet<Cinema[]>(`cinemas${cityParam(slug, "?")}`),
    enabled: engaged,
  });
  // Filters without words: the movies of /movies, in the city that page will show (this one, else
  // the saved one).
  const browseCity = city ?? loc.city;
  const browse = useBrowsableMovies(browseCity?.slug ?? null, engaged);
  const ready = searchable(q);
  // The city the dropdown searched goes along, so the results page searches it too.
  const params = new URLSearchParams(chosen);
  const allHref = `/search?q=${encodeURIComponent(normalizeQuery(q))}${cityParam(slug)}${filterParams(params)}`;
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
  const inReach = ready
    ? [
        ...moviesQ.movies.filter(byTitle),
        ...moviesQ.movies.filter((m) => !byTitle(m) && byGenre(m)),
      ]
    : browse.movies;
  const filterValues = filterOptions(ready ? moviesQ.movies : browse.movies, msg);
  const filters = parseFilters(params, filterValues);
  const filterCount = Object.values(filters).flat().length;
  const filtering = filterCount > 0;
  const most = filtering ? MAX_FILTERED : MAX_MOVIES;
  const groups = filterGroups(inReach, filters, filterValues, msg)
    // One value or fewer: nothing to choose.
    .filter((g) => g.choices.length > 1 || g.choices.some((c) => c.on));
  const matching = applyFilters(ready ? inReach : sortMovies(inReach, "cinemas"), filters);
  const localMovies: Option[] = ready || filtering ? matching.slice(0, most).map(toOption) : [];
  const browseHref = `/movies${`${cityParam(browseCity?.slug)}${
    browse.date ? `&date=${browse.date}` : ""
  }${filterParams(params)}`.replace("&", "?")}`;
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
      : applyFilters(asListed(apiQ.data?.data.movies ?? [], moviesQ.movies), filters)
          .slice(0, most)
          .map(toOption);
  // A cinema has no genre, language or format: with a filter on, only movies can match.
  const cinemas: Option[] =
    ready && !filtering
      ? (cinemasQ.data?.data ?? [])
          .filter(
            (c) =>
              wordPrefixMatch(c.name, q) ||
              (locale === "ur" && wordPrefixMatch(msg.cities[c.city], q)),
          )
          .slice(0, MAX_CINEMAS)
          .map((c) => ({ href: `/cinemas/${c.id}`, title: c.name, sub: c.address }))
      : [];
  const loading = !ready
    ? browse.isPending
    : moviesQ.isPending ||
      (cinemasQ.isPending && !filtering) ||
      (localMovies.length === 0 && (settled !== term || (askApi && apiQ.isPending)));
  // An empty box: the movies on at the most cinemas.
  const popular: Option[] =
    ready || filtering
      ? []
      : [...moviesQ.movies]
          .sort((a, b) => b.cinemaIds.length - a.cinemaIds.length)
          .slice(0, MAX_POPULAR)
          .map(toOption);
  const found = movies.length + cinemas.length > 0;
  const mode: PanelMode =
    !ready && !filtering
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
  const showPanel = engaged && panel && (mode !== "none" || filtersOpen);
  // The way to everything that matches: the words' results page, or /movies for filters alone.
  const more: Option = ready
    ? { href: allHref, title: msg.nav.seeAll }
    : { href: browseHref, title: plural(msg.list.show, matching.length) };
  const options: Option[] =
    mode === "popular" ? popular : mode === "results" ? [...movies, ...cinemas, more] : [];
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

  const toggleFilters = () => {
    setPanel(true);
    setFiltersOpen(!filtersOpen);
    setFilterGroup(filtersOpen ? null : (groups[0]?.key ?? null));
  };
  const filterBy = (next: string) => {
    setChosen(next);
    setActive(-1);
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
      const option = showPanel && active >= 0 ? options[active] : null;
      const to = option ?? (ready || filtering ? more : null);
      if (!to) return;
      router.push(to.href);
      if (to.href === more.href) onMore();
    }
  };

  /**
   * Going to the results page or /movies closes search; on that page itself the path stays the
   * same, so the "new page" reset above doesn't. The results page moves focus to its heading.
   */
  const onMore = () => {
    if (pathname === (ready ? "/search" : "/movies")) closeSearch(!ready);
  };

  /** The Search link opens the field in place (on /search too, with the page's query). */
  const onSearchLink = (e: MouseEvent) => {
    e.preventDefault();
    if (searching) closeSearch();
    else openSearch();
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
      onClick={o.href === more.href ? onMore : undefined}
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

  /** The language and the city: in the bar, or under 900px in the menu. Never in both. */
  const end = (
    <div className="nav-end">
      {languages ? <LanguageSwitch /> : null}
      <div className="nav-popwrap" data-pop="city" onKeyDown={onTriggerKey("city")}>
        <button
          ref={cityBtn}
          type="button"
          className="nav-city"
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
  );
  const pages = (className: string) =>
    tabs.map((t) => (
      <Link
        key={t.key}
        href={t.href}
        className={className}
        data-label={t.label}
        aria-current={current === t.key ? "page" : undefined}
        onClick={() => setMenu(false)}
      >
        {t.label}
      </Link>
    ));

  return (
    <header ref={header} className="site-header" data-search={searching ? "" : undefined}>
      <div className="site-bar">
        <span className="bar-shape" aria-hidden="true">
          <i />
          <i />
          <i />
          <u />
          <b />
        </span>

        <button
          ref={menuBtn}
          type="button"
          className="nav-round nav-menu-btn"
          aria-label={msg.nav.menu}
          aria-expanded={menu}
          aria-controls={`${id}-menu`}
          onClick={() => {
            setPop(null);
            setMenu(!menu);
          }}
        >
          <i />
          <i />
          <i />
        </button>
        <div
          id={`${id}-menu`}
          className="nav-menu"
          data-open={menu ? "" : undefined}
          onBlur={(e) => {
            const to = e.relatedTarget as Node | null;
            if (to && !header.current?.contains(to)) setMenu(false);
          }}
        >
          <div className="nav-menu-in">
            <nav aria-label={msg.nav.sections}>{pages("nav-menu-item")}</nav>
            {narrow ? end : null}
          </div>
        </div>

        <Link
          href="/"
          className="site-brand"
          translate="no"
          aria-label={fill(msg.nav.home, { site: SITE_NAME })}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- next/image adds CSP-blocked inline styles */}
          <img
            className="nav-mark"
            src="/logo-header-on-dark.webp"
            alt="Wadi"
            width={45}
            height={46}
            loading="eager"
          />
          <span className="nav-wordmark">{SITE_NAME}</span>
        </Link>

        <nav ref={tabRow} aria-label={msg.nav.primary} className="nav-tabs">
          {pages("nav-tab")}
          {/* Two lights: one fades into the other when the colour changes. */}
          <span className="nav-beam" aria-hidden="true">
            <span className="nav-glow" data-on="">
              <i />
            </span>
            <span className="nav-glow">
              <i />
            </span>
          </span>
        </nav>

        <div className="nav-tools">
          <div
            className="nav-finder"
            onBlur={(e) => {
              const to = e.relatedTarget as Node | null;
              if (searching && to && !e.currentTarget.contains(to) && media(WIDE))
                closeSearch(false);
            }}
            onKeyDown={(e) => {
              // From a filter or a button; the field handles its own.
              if (e.key !== "Escape" || e.defaultPrevented || !searching) return;
              e.preventDefault();
              closeSearch();
            }}
          >
            <div className="nav-box">
              <span className="field-shape" aria-hidden="true">
                <span className="field-ring">
                  <i />
                </span>
                <span>
                  <i />
                </span>
              </span>
              <Link
                ref={searchPill}
                href="/search"
                className="nav-round nav-search-pill"
                aria-label={msg.nav.search}
                aria-current={current === "search" ? "page" : undefined}
                aria-expanded={searching}
                title={searching ? undefined : msg.nav.searchTitle}
                onClick={onSearchLink}
              >
                <Icon d={glass} size={18} />
              </Link>
              <form
                role="search"
                action={localPath(locale, "/search")}
                className="nav-search nav-field"
                inert={!searching}
                onSubmit={(e) => e.preventDefault()}
              >
                <input
                  ref={input}
                  type="search"
                  name="q"
                  role="combobox"
                  aria-label={msg.nav.searchLabel}
                  placeholder={narrow ? msg.search.placeholder : msg.nav.placeholder}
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
                    setFilterGroup(null); // the pills make room for the matches
                  }}
                  onKeyDown={onSearchKey}
                />
                <button
                  type="button"
                  className="nav-filter"
                  aria-label={
                    filtering ? fill(msg.list.filtersActive, { n: filterCount }) : msg.list.filters
                  }
                  title={msg.list.filters}
                  aria-expanded={filtersOpen}
                  aria-controls={`${id}-filters`}
                  disabled={groups.length === 0}
                  onClick={toggleFilters}
                >
                  <Icon d={<path d="M4 6h16M7 12h10M10 18h4" />} size={18} />
                  {filtering ? <span className="nav-filter-count">{filterCount}</span> : null}
                </button>
                <button
                  type="button"
                  className="nav-close"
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
            </div>
            <div className="nav-pop nav-results" hidden={!showPanel}>
              <div className="nav-results-view">
                {groups.length > 0 ? (
                  <SearchFilters
                    id={`${id}-filters`}
                    groups={groups}
                    open={filtersOpen}
                    group={filterGroup}
                    onGroup={setFilterGroup}
                    onToggle={(key, value) => filterBy(toggleFilter(params, key, value))}
                  />
                ) : null}
                <div className="nav-filters-sum">
                  {/* How many movies a choice leaves, read out too. */}
                  <p role="status">
                    {filtering && localMovies.length > 0
                      ? plural(msg.movieCount, matching.length)
                      : ""}
                  </p>
                  {filtering && mode === "results" ? (
                    <button
                      type="button"
                      onClick={() => {
                        filterBy("");
                        input.current?.focus();
                      }}
                    >
                      {msg.list.clearAll}
                    </button>
                  ) : null}
                </div>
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
                        {ready
                          ? rich(msg.nav.nothing, { q: <bdi>{q.trim()}</bdi> })
                          : msg.list.noMatch}
                      </p>
                      {ready ? (
                        <p className="nav-empty-help">
                          {filtering ? msg.list.noMatch : msg.nav.help}
                        </p>
                      ) : null}
                    </div>
                    {filtering ? (
                      <div className="nav-suggest">
                        <button
                          type="button"
                          className="chip"
                          onClick={() => {
                            filterBy("");
                            input.current?.focus();
                          }}
                        >
                          {msg.list.clear}
                        </button>
                      </div>
                    ) : suggestions.length > 0 ? (
                      <div className="nav-suggest" aria-label={msg.nav.suggestions} role="group">
                        {suggestions.map((s) => (
                          <button key={s} type="button" className="chip" onClick={() => suggest(s)}>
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
                        {ready || !browseCity
                          ? msg.movies
                          : fill(msg.list.inCity, { city: cityName(browseCity) })}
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
          {narrow ? null : end}
        </div>
      </div>
    </header>
  );
}

function menuItems(menu: Element): HTMLElement[] {
  return Array.from(
    menu.querySelectorAll<HTMLElement>('[role="option"], [role="menuitem"]'),
  ).filter(visible);
}

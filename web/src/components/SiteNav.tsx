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
  type ReactNode,
} from "react";
import { useLocation } from "../features/location/useLocation";
import { normalizeQuery, searchable, wordPrefixMatch } from "../features/search/match";
import { useSearchableMovies } from "../features/movies/useSearchableMovies";
import { browserGet } from "../lib/api";
import { CITIES } from "../lib/cities";
import { CONTACT_EMAIL, SITE_NAME } from "../lib/site";
import { CHOOSE_CITY_EVENT } from "./ChangeCity";
import type { Cinema, Movie } from "../lib/types";

/**
 * The site nav (ui.md §2, PR 3): the index.html shell. It loads as a pull-tab; the tab opens
 * a floating capsule with the brand, the tabs (Movies, Cinemas, Near me), search, the city
 * pill and More. Only the chevron collapses it again; Escape never does.
 *
 * Motion (ui.md §1.4): Web Animations on clip-path, transform and opacity only, never
 * layout. Every animation ends by cancelling itself, so the resting state is always the CSS
 * one (globals.css, "Site nav"); a click during an animation reverses it. With reduced
 * motion it is a 120 ms opacity change.
 *
 * Search is text-only and makes no request per keystroke (plan P3-09): it filters the
 * city's movie and cinema lists (the same cached requests as /search), loaded when search
 * opens. Enter goes to /search?q=, which also asks the API.
 */

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"; // --motion-ease
const DROP = "cubic-bezier(0.34, 1.45, 0.64, 1)";
const OUT = "cubic-bezier(0.4, 0, 0.2, 1)";
const TAB_W = 168;
const TAB_H = 46;
const MAX_MOVIES = 5;
/** Pause in typing before the nav asks the search API (only when nothing local matches). */
export const API_SEARCH_DELAY_MS = 300;
const MAX_CINEMAS = 3;

type Pop = "city" | "more" | null;
type Phase = "nav" | "search" | null;

interface Option {
  href: string;
  title: string;
  sub?: string;
}

// Skips items hidden by the breakpoint rules (More repeats the tabs only when they are hidden).
const visible = (el: Element) => el.checkVisibility?.() ?? true;

/** No animation: reduced motion, or no Web Animations (tests). */
const still = (el: HTMLElement) =>
  typeof el.animate !== "function" ||
  typeof matchMedia !== "function" ||
  matchMedia("(prefers-reduced-motion: reduce)").matches;

const ANIM: KeyframeAnimationOptions = { fill: "both" };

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

export function SiteNav() {
  const pathname = usePathname();
  const router = useRouter();
  const loc = useLocation();
  const id = useId();

  const pageCity = CITIES.find((c) => pathname === `/${c.slug}`);
  const city = pageCity ?? loc.city;
  const current =
    pathname === "/" || pageCity || pathname.startsWith("/movies/")
      ? "movies"
      : pathname.startsWith("/cinemas/")
        ? "cinemas"
        : pathname === "/near-me"
          ? "near"
          : null;
  const tabs = [
    { key: "movies", label: "Movies", href: `/${city.slug}` },
    { key: "cinemas", label: "Cinemas", href: `/${city.slug}#cinemas` },
    { key: "near", label: "Near me", href: "/near-me" },
  ];

  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState(true);
  const [searching, setSearching] = useState(false);
  const [pop, setPop] = useState<Pop>(null);
  const [q, setQ] = useState("");
  const [panel, setPanel] = useState(true);
  const [active, setActive] = useState(-1);

  // A new page closes search and menus, never the bar.
  const [page, setPage] = useState(pathname);
  if (page !== pathname) {
    setPage(pathname);
    setPop(null);
    setSearching(false);
    setQ("");
  }

  const header = useRef<HTMLElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const tab = useRef<HTMLButtonElement>(null);
  const brand = useRef<HTMLAnchorElement>(null);
  const searchBtn = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const cityBtn = useRef<HTMLButtonElement>(null);
  const moreBtn = useRef<HTMLButtonElement>(null);

  const want = useRef(false); // where the nav animation is heading
  const anims = useRef<Animation[]>([]);
  const phase = useRef<Phase>(null);
  const pendingSearch = useRef(false);
  /** Keys typed after `/` while the bar is still opening, handed to the search box. */
  const typeAhead = useRef("");
  const pendingCity = useRef(false);
  const afterSearch = useRef<"button" | "collapse" | null>(null);
  const closedW = useRef(0);
  const mounted = useRef({ open: false, searching: false });

  const clear = () => {
    anims.current.forEach((a) => a.cancel());
    anims.current = [];
    phase.current = null;
    if (header.current) delete header.current.dataset.anim;
  };

  const play = (kind: Phase, list: Animation[], done: () => void) => {
    clear();
    phase.current = kind;
    anims.current = list;
    if (header.current) header.current.dataset.anim = "";
    Promise.all(list.map((a) => a.finished)).then(done, () => undefined);
  };

  /** End of a nav animation, forwards or reversed. Collapsing hands over to React. */
  const settleNav = () => {
    if (!want.current) {
      setOpen(false); // the layout effect clears the animations before the next paint
      return;
    }
    clear();
    if (pendingSearch.current) {
      pendingSearch.current = false;
      openSearch();
    }
    if (pendingCity.current) {
      pendingCity.current = false;
      setPop("city");
    }
  };

  const expand = () => {
    want.current = true;
    setFresh(false);
    if (phase.current === "nav") {
      anims.current.forEach((a) => a.reverse()); // reopening mid-collapse
      brand.current?.focus();
      return;
    }
    setOpen(true);
  };

  const collapse = () => {
    const h = header.current;
    const s = shadow.current;
    if (!h || !s) return;
    setPop(null);
    if (searching) {
      afterSearch.current = "collapse";
      closeSearch();
      return;
    }
    want.current = false;
    pendingSearch.current = false;
    typeAhead.current = "";
    pendingCity.current = false;
    if (phase.current === "nav") {
      anims.current.forEach((a) => a.reverse()); // closing mid-expand
      return;
    }
    if (still(h)) {
      if (typeof h.animate !== "function") settleNav();
      else
        play(
          "nav",
          [h.animate([{ opacity: 1 }, { opacity: 0.7 }], { ...ANIM, duration: 120 })],
          settleNav,
        );
      return;
    }
    const { clip, at, items, y } = geometry(h);
    play(
      "nav",
      [
        ...items.map((el) =>
          el.animate([{ opacity: 1 }, { opacity: 0 }], {
            ...ANIM,
            duration: 80,
            easing: "ease-out",
          }),
        ),
        s.animate([{ opacity: 1 }, { opacity: 0 }], { ...ANIM, duration: 180, easing: "ease-out" }),
        h.animate([{ clipPath: "inset(0 round 999px)" }, { clipPath: clip }], {
          ...ANIM,
          duration: 300,
          delay: 40,
          easing: OUT,
        }),
        h.animate([{ transform: at(y) }, { transform: at(0) }], {
          ...ANIM,
          duration: 300,
          delay: 40,
          easing: OUT,
        }),
      ],
      settleNav,
    );
  };

  const openSearch = () => {
    if (header.current) closedW.current = header.current.offsetWidth;
    if (typeAhead.current) {
      setQ(typeAhead.current);
      typeAhead.current = "";
    }
    setPop(null);
    setPanel(true);
    setSearching(true);
  };

  const closeSearch = () => {
    const h = header.current;
    if (!h) return;
    const done = () => {
      setSearching(false);
      setQ("");
      setActive(-1);
    };
    const shrink = (h.offsetWidth - closedW.current) / 2;
    if (still(h) || shrink <= 0) return done();
    play("search", slide(h, shrink, false), done);
  };

  // Expanding runs after React has drawn the open capsule and before the browser paints it.
  useLayoutEffect(() => {
    if (mounted.current.open === open) return;
    mounted.current.open = open;
    const h = header.current;
    const s = shadow.current;
    if (!h || !s) return;
    if (!open) {
      clear();
      tab.current?.focus();
      return;
    }
    if (!pendingSearch.current && !pendingCity.current) brand.current?.focus();
    if (still(h)) {
      if (typeof h.animate !== "function") settleNav();
      else
        play(
          "nav",
          [h.animate([{ opacity: 0.7 }, { opacity: 1 }], { ...ANIM, duration: 120 })],
          settleNav,
        );
      return;
    }
    const { clip, at, items, y } = geometry(h);
    play(
      "nav",
      [
        h.animate([{ clipPath: clip }, { clipPath: "inset(0 round 999px)" }], {
          ...ANIM,
          duration: 480,
          easing: EASE,
        }),
        h.animate([{ transform: at(0) }, { transform: at(y) }], {
          ...ANIM,
          duration: 520,
          easing: DROP,
        }),
        s.animate([{ opacity: 0 }, { opacity: 1 }], {
          ...ANIM,
          duration: 400,
          delay: 80,
          easing: "ease-out",
        }),
        ...items.map((el, i) =>
          el.animate(
            [
              { opacity: 0, transform: "translateY(6px)" },
              { opacity: 1, transform: "none" },
            ],
            { ...ANIM, duration: 200, delay: 140 + i * 35, easing: EASE },
          ),
        ),
      ],
      settleNav,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs on open/close only
  }, [open]);

  useLayoutEffect(() => {
    if (mounted.current.searching === searching) return;
    mounted.current.searching = searching;
    const h = header.current;
    if (!h) return;
    if (searching) {
      input.current?.focus();
      const grow = (h.offsetWidth - closedW.current) / 2;
      if (!still(h) && grow > 0) play("search", slide(h, grow, true), clear);
      return;
    }
    clear();
    const next = afterSearch.current;
    afterSearch.current = null;
    if (next === "collapse") collapse();
    else if (next === "button") searchBtn.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs on open/close only
  }, [searching]);

  // The shadow sits outside the capsule (so the clip never cuts it) and follows its size.
  useEffect(() => {
    const h = header.current;
    const s = shadow.current;
    if (!h || !s || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      s.style.width = `${h.offsetWidth}px`;
      s.style.height = `${h.offsetHeight}px`;
    });
    ro.observe(h);
    return () => {
      ro.disconnect();
      anims.current.forEach((a) => a.cancel());
    };
  }, []);

  // `/` opens search from anywhere except a text field or an open dialog.
  const slash = useRef<() => void>(() => undefined);
  const chooseCity = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    slash.current = () => {
      if (!want.current) {
        pendingSearch.current = true;
        expand();
      } else if (!searching) openSearch();
      else input.current?.focus();
    };
    // "Change city" on the page opens the city list, opening the bar first if needed.
    chooseCity.current = () => {
      if (!want.current) {
        pendingCity.current = true;
        expand();
      } else setPop("city");
    };
  });
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      // Typing straight after `/`: the box takes focus only once the bar has opened, so keep
      // the keys pressed meanwhile instead of losing them.
      if (pendingSearch.current && (e.key.length === 1 || e.key === "Backspace")) {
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

  // A click outside closes the open menu and hides the results.
  useEffect(() => {
    if (!pop && !searching) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element;
      if (pop && !t.closest(`[data-pop="${pop}"]`)) setPop(null);
      if (searching && !t.closest(".nav-search")) setPanel(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [pop, searching]);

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

  const go = (slug: string) => {
    setPop(null);
    cityBtn.current?.focus();
    if (pathname !== `/${slug}`) router.push(`/${slug}`);
  };

  // Search results: the city's lists, loaded once search opens.
  const moviesQ = useSearchableMovies(city.slug, searching);
  const cinemasQ = useQuery({
    queryKey: ["cinemas", city.slug],
    queryFn: () => browserGet<Cinema[]>(`cinemas?city=${city.slug}`),
    enabled: searching,
  });
  const ready = searchable(q);
  const showPanel = searching && panel && ready;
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
    searching && ready && !moviesQ.isPending && localMovies.length === 0 && settled === term;
  const apiQ = useQuery({
    queryKey: ["search", term, city.slug],
    queryFn: () =>
      browserGet<{ movies: Movie[]; cinemas: Cinema[] }>(
        `search?q=${encodeURIComponent(term)}&city=${city.slug}`,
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
      else {
        afterSearch.current = "button";
        closeSearch();
      }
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
      <div
        ref={shadow}
        className="nav-shadow"
        data-open={open ? "" : undefined}
        aria-hidden="true"
      />
      <header
        ref={header}
        className="nav-header"
        data-open={open ? "" : undefined}
        data-search={searching ? "" : undefined}
        data-fresh={fresh ? "" : undefined}
      >
        <button
          ref={tab}
          type="button"
          className="nav-tab"
          aria-expanded={open}
          aria-controls="site-nav"
          aria-label={`${SITE_NAME}, open navigation`}
          onClick={expand}
          inert={open}
        >
          <span className="nav-dot" aria-hidden="true" />
          <span>{SITE_NAME}</span>
          <span className="nav-chevron">
            <Icon d={chevron} size={12} />
          </span>
        </button>

        <nav
          id="site-nav"
          aria-label="Primary"
          className="nav-bar"
          inert={!open}
          aria-hidden={!open}
        >
          <Link
            ref={brand}
            href="/"
            className="nav-brand"
            translate="no"
            aria-label={`${SITE_NAME}, home`}
          >
            <span className="nav-dot" aria-hidden="true" />
            <span className="nav-wordmark">{SITE_NAME}</span>
          </Link>

          <div className="nav-tabs">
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
          </div>

          <div className="nav-search">
            {searching ? (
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
                  onClick={() => {
                    afterSearch.current = "button";
                    closeSearch();
                  }}
                >
                  <Icon d={<path d="M15 18l-6-6 6-6" />} size={16} />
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
                  placeholder="Movies or cinemas"
                  autoComplete="off"
                  spellCheck={false}
                  aria-autocomplete="list"
                  aria-expanded={showPanel}
                  aria-controls={`${id}-results`}
                  aria-activedescendant={showPanel && active >= 0 ? optId(active) : undefined}
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPanel(true);
                    setActive(-1);
                  }}
                  onKeyDown={onSearchKey}
                />
                <button
                  type="button"
                  className="nav-btn nav-icon"
                  aria-label={q ? "Clear search" : "Close search"}
                  onClick={() => {
                    if (q) {
                      setQ("");
                      input.current?.focus();
                    } else {
                      afterSearch.current = "button";
                      closeSearch();
                    }
                  }}
                >
                  <Icon d={<path d="M18 6L6 18M6 6l12 12" />} size={13} />
                </button>
              </form>
            ) : (
              <button
                ref={searchBtn}
                type="button"
                className="nav-btn nav-search-open"
                aria-label="Search"
                title="Search (/)"
                onClick={openSearch}
              >
                <Icon d={glass} />
                <span aria-hidden="true">Search</span>
              </button>
            )}
            <div
              id={`${id}-results`}
              role="listbox"
              aria-label="Search results"
              className="nav-pop nav-results"
              hidden={!showPanel}
            >
              {loading ? (
                <p className="nav-note" role="status">
                  Searching {city.name}…
                </p>
              ) : movies.length + cinemas.length === 0 ? (
                <p className="nav-note" role="status">
                  No movies or cinemas in {city.name} match &ldquo;{term}&rdquo;.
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

          <div className="nav-popwrap" data-pop="city" onKeyDown={onTriggerKey("city")}>
            <button
              ref={cityBtn}
              type="button"
              className="nav-btn"
              aria-label={`City: ${city.name}`}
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
              <span>{city.name}</span>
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
              {CITIES.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  role="option"
                  aria-selected={c.slug === city.slug}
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
              <div className="nav-more-tabs">
                {tabs.map((t) => (
                  <Link
                    key={t.key}
                    href={t.href}
                    role="menuitem"
                    className="nav-item"
                    aria-current={current === t.key ? "page" : undefined}
                  >
                    {t.label}
                  </Link>
                ))}
                <div className="nav-divider" role="separator" />
              </div>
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

          <button
            type="button"
            className="nav-btn nav-icon"
            aria-label="Collapse navigation"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={collapse}
          >
            <span className="nav-up">
              <Icon d={chevron} size={14} />
            </span>
          </button>
        </nav>
      </header>
    </>
  );
}

function menuItems(menu: Element): HTMLElement[] {
  return Array.from(
    menu.querySelectorAll<HTMLElement>('[role="option"], [role="menuitem"]'),
  ).filter(visible);
}

/** The collapsed (pull-tab) clip for the capsule's current size, and its resting drop. */
function geometry(h: HTMLElement) {
  const dx = Math.max(0, (h.offsetWidth - TAB_W) / 2);
  const dy = Math.max(0, h.offsetHeight - TAB_H);
  const m = new DOMMatrix(getComputedStyle(h).transform);
  return {
    clip: `inset(0 ${dx}px ${dy}px ${dx}px round 0 0 22px 22px)`,
    at: (y: number) => `matrix(1, 0, 0, 1, ${m.e}, ${y})`,
    y: m.f,
    items: Array.from(h.querySelectorAll<HTMLElement>(".nav-bar > *")).filter(visible),
  };
}

/**
 * Search opening (or closing) widens the centred capsule by 2 × `d`: the clip grows from the
 * old width while the items before the field slide left and those after it slide right, so
 * nothing jumps.
 */
function slide(h: HTMLElement, d: number, opening: boolean): Animation[] {
  const items = Array.from(h.querySelectorAll<HTMLElement>(".nav-bar > *")).filter(visible);
  const at = items.findIndex((el) => el.classList.contains("nav-search"));
  const timing = { ...ANIM, duration: opening ? 240 : 200, easing: opening ? EASE : OUT };
  const pair = <T,>(a: T, b: T) => (opening ? [a, b] : [b, a]);
  return [
    h.animate(
      pair({ clipPath: `inset(0 ${d}px round 999px)` }, { clipPath: "inset(0 round 999px)" }),
      timing,
    ),
    ...items.map((el, i) => {
      const from = i <= at ? d : -d;
      const frames =
        i === at
          ? pair(
              { opacity: 0, transform: `translateX(${from}px)` },
              { opacity: 1, transform: "none" },
            )
          : pair({ transform: `translateX(${from}px)` }, { transform: "none" });
      return el.animate(frames, timing);
    }),
  ];
}

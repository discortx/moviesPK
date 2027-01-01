"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

/**
 * The page's location scope (design.md §G.2). The nav's city menu is the site's only city
 * selector, so a page whose content follows a city it does not take from its path (a movie's
 * showtimes with `?city=`, Search, Near me) tells the nav two things here:
 * - `city`: the slug its content shows (null: all cities), so the nav names the same city as
 *   the content;
 * - `onChoose`: what to do when the visitor picks a city in the nav, instead of going to that
 *   city's page (the nav has already saved or forgotten the choice).
 * Pages without a scope (home, city pages, cinema and info pages) register nothing, and the
 * nav goes to the chosen city's page.
 *
 * The nav, in turn, registers `openCityMenu`, so a page can send someone to the one selector
 * ("Choose a city" on Near me) instead of drawing a second one. And `/movies` registers its
 * filter card, so the Filters button in the nav's search field opens that one there.
 */
export interface PageScope {
  city: string | null;
  onChoose: (slug: string | null) => void;
}

interface PageScopeValue {
  scope: PageScope | null;
  setScope: (scope: PageScope | null) => void;
  openCityMenu: () => void;
  setCityMenuOpener: (open: (() => void) | null) => void;
  openFilters: () => void;
  setFilterOpener: (open: (() => void) | null) => void;
}

/** Outside the provider there is no nav to tell: registering and opening do nothing. */
const NO_NAV: PageScopeValue = {
  scope: null,
  setScope: () => undefined,
  openCityMenu: () => undefined,
  setCityMenuOpener: () => undefined,
  openFilters: () => undefined,
  setFilterOpener: () => undefined,
};

const PageScopeContext = createContext<PageScopeValue>(NO_NAV);

export function PageScopeProvider({ children }: { children: ReactNode }) {
  const [scope, setScope] = useState<PageScope | null>(null);
  const opener = useRef<(() => void) | null>(null);
  const setCityMenuOpener = useCallback((open: (() => void) | null) => {
    opener.current = open;
  }, []);
  const openCityMenu = useCallback(() => opener.current?.(), []);
  const filterOpener = useRef<(() => void) | null>(null);
  const setFilterOpener = useCallback((open: (() => void) | null) => {
    filterOpener.current = open;
  }, []);
  const openFilters = useCallback(() => filterOpener.current?.(), []);
  const value = useMemo(
    () => ({
      scope,
      setScope,
      openCityMenu,
      setCityMenuOpener,
      openFilters,
      setFilterOpener,
    }),
    [scope, openCityMenu, setCityMenuOpener, openFilters, setFilterOpener],
  );
  return <PageScopeContext.Provider value={value}>{children}</PageScopeContext.Provider>;
}

function usePageScopeContext(): PageScopeValue {
  return useContext(PageScopeContext);
}

/**
 * Registers this page's scope while it is mounted. `onChoose` may change on every render: the
 * nav always calls the latest one.
 */
export function useRegisterPageScope(city: string | null, onChoose: PageScope["onChoose"]) {
  const { setScope } = usePageScopeContext();
  const latest = useRef(onChoose);
  useEffect(() => {
    latest.current = onChoose;
  });
  useEffect(() => {
    setScope({ city, onChoose: (slug) => latest.current(slug) });
  }, [city, setScope]);
  useEffect(() => () => setScope(null), [setScope]);
}

/** The registered scope, for the nav (null: the page has none). */
export function usePageScope(): PageScope | null {
  return usePageScopeContext().scope;
}

/** Opens the nav's city menu (design.md §F.2): the one place a city is chosen. */
export function useOpenCityMenu(): () => void {
  return usePageScopeContext().openCityMenu;
}

/** Calls the latest `open` while mounted, whichever side registers it. */
function useOpener(open: () => void, register: (open: (() => void) | null) => void) {
  const latest = useRef(open);
  useEffect(() => {
    latest.current = open;
  });
  useEffect(() => {
    register(() => latest.current());
    return () => register(null);
  }, [register]);
}

/** For the nav: how other components open its city menu. */
export function useCityMenuOpener(open: () => void) {
  useOpener(open, usePageScopeContext().setCityMenuOpener);
}

/** Opens the page's own filter card (`/movies`), for the nav. */
export function useOpenFilters(): () => void {
  return usePageScopeContext().openFilters;
}

/** For `/movies`: how the nav opens its filter card. */
export function useFilterOpener(open: () => void) {
  useOpener(open, usePageScopeContext().setFilterOpener);
}

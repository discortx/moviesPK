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
 * ("Choose a city" on Near me) instead of drawing a second one.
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
}

/** Outside the provider there is no nav to tell: registering and opening do nothing. */
const NO_NAV: PageScopeValue = {
  scope: null,
  setScope: () => undefined,
  openCityMenu: () => undefined,
  setCityMenuOpener: () => undefined,
};

const PageScopeContext = createContext<PageScopeValue>(NO_NAV);

export function PageScopeProvider({ children }: { children: ReactNode }) {
  const [scope, setScope] = useState<PageScope | null>(null);
  const opener = useRef<(() => void) | null>(null);
  const setCityMenuOpener = useCallback((open: (() => void) | null) => {
    opener.current = open;
  }, []);
  const openCityMenu = useCallback(() => opener.current?.(), []);
  const value = useMemo(
    () => ({ scope, setScope, openCityMenu, setCityMenuOpener }),
    [scope, openCityMenu, setCityMenuOpener],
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

/** For the nav: how other components open its city menu. */
export function useCityMenuOpener(open: () => void) {
  const { setCityMenuOpener } = usePageScopeContext();
  const latest = useRef(open);
  useEffect(() => {
    latest.current = open;
  });
  useEffect(() => {
    setCityMenuOpener(() => latest.current());
    return () => setCityMenuOpener(null);
  }, [setCityMenuOpener]);
}

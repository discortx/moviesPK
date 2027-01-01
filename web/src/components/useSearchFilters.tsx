"use client";

import { useRef, useState, type ReactNode } from "react";
import { useMessages } from "../features/locale/LocaleProvider";
import { usePathname, useRouter } from "../features/locale/navigation";
import {
  FILTER_KEYS,
  applyFilters,
  filterGroups,
  filterOptions,
  parseFilters,
  parseSort,
  sortChoices,
  toggleFilter,
  withFilter,
} from "../features/movies/filters";
import { useBrowsableMovies } from "../features/movies/useSearchableMovies";
import { FilterSheet, type FilterSheetHandle } from "./FilterSheet";

/**
 * The filter card behind the Filters button in the nav's search field (design.md §0.6, M33), on
 * every page but `/movies`, which has its own. The choices are kept here, not in the address:
 * "Show N movies" opens `/movies` with them. They are forgotten on the next page.
 *
 * Nothing is drawn until search has been opened once, so the card adds nothing to a page's HTML.
 */
export function useSearchFilters(
  /** The city `/movies` will show; null for all cities. */
  citySlug: string | null,
  /** Search is open: load the lists. */
  enabled: boolean,
): { ready: boolean; open: (from: HTMLElement | null) => void; card: ReactNode } {
  const msg = useMessages();
  const router = useRouter();
  const pathname = usePathname();
  const sheet = useRef<FilterSheetHandle>(null);
  const { movies, date } = useBrowsableMovies(citySlug, enabled);
  const [used, setUsed] = useState(false);
  if (enabled && !used) setUsed(true);

  const [choice, setChoice] = useState({ page: pathname, query: "" });
  const change = (next: (params: URLSearchParams) => string) =>
    setChoice((c) => ({
      page: pathname,
      query: next(new URLSearchParams(c.page === pathname ? c.query : "")),
    }));
  const params = new URLSearchParams(choice.page === pathname ? choice.query : "");
  const options = filterOptions(movies, msg);
  const filters = parseFilters(params, options);
  const sort = parseSort(params);

  const show = () => {
    // From what is on the card, not `params`: a choice the city's list lacks stays behind.
    const to = new URLSearchParams();
    if (citySlug) to.set("city", citySlug);
    if (date) to.set("date", date);
    for (const key of FILTER_KEYS) if (filters[key].length > 0) to.set(key, filters[key].join());
    if (sort !== "cinemas") to.set("sort", sort);
    to.sort();
    const query = to.toString();
    router.push(`/movies${query ? `?${query}` : ""}`);
  };

  return {
    ready: movies.length > 0,
    open: (from) => sheet.current?.open(from),
    card: used ? (
      <FilterSheet
        ref={sheet}
        groups={filterGroups(movies, filters, options, msg)}
        sort={{ value: sort, choices: sortChoices(msg) }}
        found={applyFilters(movies, filters).length}
        canClear={sort !== "cinemas" || FILTER_KEYS.some((key) => filters[key].length > 0)}
        onToggle={(key, value) => change((p) => toggleFilter(p, key, value))}
        onSort={(value) => change((p) => withFilter(p, "sort", value === "cinemas" ? null : value))}
        onClear={() => change(() => "")}
        onShow={show}
      />
    ) : null,
  };
}

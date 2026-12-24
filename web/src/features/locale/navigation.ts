"use client";

import { usePathname as useNextPathname, useRouter as useNextRouter } from "next/navigation";
import { useMemo } from "react";
import { localPath, splitLocale } from "../../lib/locale";
import { useLocale } from "./LocaleProvider";

/**
 * Next's navigation hooks for a site in two languages. Components read and write plain
 * addresses (`/movies`); these keep the reader in the language of the page they are on.
 */

/** The page's plain address, without the language (`/ur/movies` → `/movies`). */
export function usePathname(): string {
  return splitLocale(useNextPathname()).path;
}

type Router = ReturnType<typeof useNextRouter>;

/** Next's router; `push`, `replace` and `prefetch` take plain addresses. */
export function useRouter(): Router {
  const router = useNextRouter();
  const locale = useLocale();
  return useMemo(
    () => ({
      ...router,
      push: (href, ...options) => router.push(localPath(locale, href), ...options),
      replace: (href, ...options) => router.replace(localPath(locale, href), ...options),
      prefetch: (href, ...options) => router.prefetch(localPath(locale, href), ...options),
    }),
    [router, locale],
  );
}

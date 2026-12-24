"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "../../lib/locale";

const LocaleContext = createContext<Locale>("en");

/** The page's language for client components (the root layout sets it from the address). */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

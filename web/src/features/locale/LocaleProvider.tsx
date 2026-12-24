"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Locale } from "../../lib/locale";
import type { Messages } from "../../messages/en";
import fallback from "../../messages/fallback";

const LocaleContext = createContext<{ locale: Locale; messages: Messages | null }>({
  locale: "en",
  messages: fallback,
});

/**
 * The page's language and lines for client components: the root layout sets both from the
 * address, so a page carries its own language's lines and never the other's.
 */
export function LocaleProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: ReactNode;
}) {
  const value = useMemo(() => ({ locale, messages }), [locale, messages]);
  return <LocaleContext value={value}>{children}</LocaleContext>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext).locale;
}

export function useMessages(): Messages {
  const { messages } = useContext(LocaleContext);
  if (!messages) throw new Error("useMessages needs a LocaleProvider");
  return messages;
}

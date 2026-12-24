"use client";

import { useLocale, useMessages } from "../features/locale/LocaleProvider";
import type { Locale } from "../lib/locale";
import { MAIN_ID } from "../lib/site";
import type { Pages } from "../messages/pages.en";
import { Link } from "./LocaleLink";

/** The missing movie's page. A not-found file gets no `params`, so it hands over both texts. */
export function MovieGone({ text }: { text: Record<Locale, Pages["movieGone"]> }) {
  const t = text[useLocale()];
  const msg = useMessages();
  return (
    <main
      id={MAIN_ID}
      tabIndex={-1}
      className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-4 py-16"
    >
      <h1 className="text-2xl font-semibold">{t.title}</h1>
      <p className="text-muted">{t.lead}</p>
      <p>
        <Link href="/" className="font-medium">
          {msg.home.now}
        </Link>
      </p>
    </main>
  );
}

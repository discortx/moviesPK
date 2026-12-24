"use client";

import { useLocale, useMessages } from "../features/locale/LocaleProvider";
import { usePathname } from "../features/locale/navigation";
import { useUrlQuery } from "../features/url/useUrlQuery";
import { HTML_LANG, localPath, type Locale } from "../lib/locale";

/**
 * The language switch (design.md §0.6, M29; rulebook GR-LN-2): `EN | اردو` in the nav from
 * 1000px, one button with the other language's name below that, and a line in the footer.
 *
 * Each is a real link to the same page in the other language, with the page's query (city, day,
 * filters, search words). It loads the page anew on purpose: the new language arrives from the
 * server whole, with its direction and typefaces, so nothing turns round on screen. Clicks
 * also remember the choice and the reader's place (LanguageScript.tsx). Without JavaScript it is
 * still a link.
 */

const NAMES: Record<Locale, string> = { en: "English", ur: "اردو" };

function useOther() {
  const locale = useLocale();
  const path = usePathname();
  const { query, reader } = useUrlQuery();
  const other: Locale = locale === "ur" ? "en" : "ur";
  const href = localPath(other, path) + (query ? `?${query}` : "");
  return {
    reader,
    link: { href, hrefLang: HTML_LANG[other].lang, lang: other, "data-language": other },
    other,
  };
}

/** "اردو" is drawn (globals.css), so an English page needs no Urdu typeface for one word. */
function Name({ of }: { of: Locale }) {
  return of === "ur" ? (
    <span className="lang-urdu">
      <span className="sr-only">{NAMES.ur}</span>
    </span>
  ) : (
    <span aria-hidden="true">EN</span>
  );
}

export function LanguageSwitch() {
  const msg = useMessages();
  const { other, reader, link } = useOther();
  const side = (of: Locale) =>
    of === other ? (
      <a key={of} {...link} className="lang-side">
        <Name of={of} />
        {of === "en" ? <span className="sr-only">{NAMES.en}</span> : null}
      </a>
    ) : (
      <span key={of} className="lang-side" aria-current="true" lang={of}>
        <Name of={of} />
        {of === "en" ? <span className="sr-only">{NAMES.en}</span> : null}
      </span>
    );
  return (
    <div className="lang-switch" role="group" aria-label={msg.nav.language} dir="ltr">
      {reader}
      {side("en")}
      {side("ur")}
    </div>
  );
}

/** The footer's line: the other language, by its own name. */
export function LanguageLink({ className }: { className?: string }) {
  const { other, reader, link } = useOther();
  return (
    <>
      {reader}
      <a {...link} className={className}>
        {other === "ur" ? <Name of="ur" /> : NAMES.en}
      </a>
    </>
  );
}

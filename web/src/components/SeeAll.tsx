import { Link } from "./LocaleLink";

/**
 * The olive-bordered button at the end of a row's heading (owner, 2026-12-23): "All horror
 * movies →". On a phone it shortens to `short`; the rest of the name stays for screen readers.
 */
export function SeeAll({
  href,
  text,
  short = null,
}: {
  href: string;
  text: string;
  /** The words shown on a phone, and what a screen reader adds to them. */
  short?: { text: string; rest: string } | null;
}) {
  return (
    <Link href={href} className="see-all">
      <span className={short ? "see-all-long" : undefined}>{text}</span>
      {short ? (
        <span className="see-all-short">
          {short.text}
          <span className="sr-only"> {short.rest}</span>
        </span>
      ) : null}
      <svg className="flip-rtl" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </Link>
  );
}

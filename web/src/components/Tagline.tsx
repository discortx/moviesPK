"use client";

import { Fragment, type ReactNode } from "react";
import { useMessages } from "../features/locale/LocaleProvider";
import { fill } from "../messages/format";
import { InView } from "./InView";

/**
 * The home and city pages' two animated headlines (design.md §0.6, M22; owner, 2026-12-23):
 * each word rises out of its own mask, then a brush line draws itself under the last words.
 * Styles and timing: globals.css, `.tagline`.
 */

/** One word; `i` is its place in the headline, for the stagger. */
function Word({ i, className, children }: { i: number; className?: string; children: ReactNode }) {
  return (
    <span className="tag-word" data-i={i}>
      <span className={className}>{children}</span>
    </span>
  );
}

const brush = (
  <svg viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden="true">
    <path d="M4 9 C 60 3, 120 12, 170 7 S 260 3, 296 8" />
  </svg>
);

/** One line's words. A word of the script is never split: Urdu letters join. */
function Words({
  words,
  from,
  accent,
  accentClass,
}: {
  words: readonly string[];
  /** The first word's place in the whole headline. */
  from: number;
  accent?: number;
  accentClass?: string;
}) {
  return words.map((w, k) => (
    <Fragment key={k}>
      {k > 0 ? " " : null}
      <Word i={from + k} className={from + k === accent ? accentClass : undefined}>
        {w}
      </Word>
    </Fragment>
  ));
}

/** "All of Pakistan's showtimes, in one place"; a city page names its city (`place`). */
export function Tagline({ place }: { place: string | null }) {
  const { top, pakistan } = useMessages().taglines;
  const first = top.first.map((w) => fill(w, { place: place ?? pakistan }));
  return (
    <InView as="section" held className="tagline tagline-top">
      <h2>
        <span className="tag-line">
          <Words words={first} from={0} accent={top.accent} accentClass="tag-drift" />
        </span>{" "}
        <span className="tag-line">
          <span className="tag-brush">
            <Words words={top.second} from={first.length} />
            {brush}
          </span>
        </span>
      </h2>
    </InView>
  );
}

/** "Find the screen closest to you", over the cinema tickets. */
export function CinemaTagline() {
  const text = useMessages().taglines.cinemas;
  return (
    <InView as="section" held className="tagline tagline-cinemas">
      <h2>
        <span className="tag-line">
          <Words words={text.first} from={0} accent={text.accent} accentClass="tag-shine" />
        </span>{" "}
        <span className="tag-line">
          <span className="tag-brush">
            <Words words={text.second} from={text.first.length} />
            {brush}
          </span>
          <span className="tag-pin" aria-hidden="true">
            <i />
            <i />
            <svg viewBox="0 0 24 30">
              <path
                fill="currentColor"
                d="M12 0C5.4 0 0 5.2 0 11.7 0 20 12 30 12 30s12-10 12-18.3C24 5.2 18.6 0 12 0Zm0 16.2a4.6 4.6 0 1 1 0-9.2 4.6 4.6 0 0 1 0 9.2Z"
              />
            </svg>
          </span>
        </span>
      </h2>
    </InView>
  );
}

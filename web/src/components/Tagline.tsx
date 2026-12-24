import type { ReactNode } from "react";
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

/** "All of Pakistan's showtimes, in one place" (a city page names its city). */
export function Tagline({ place }: { place: string }) {
  return (
    <InView as="section" held className="tagline tagline-top">
      <h2>
        <span className="tag-line">
          <Word i={0}>All</Word> <Word i={1}>of</Word> <Word i={2}>{place}&apos;s</Word>{" "}
          <Word i={3} className="tag-drift">
            showtimes,
          </Word>
        </span>{" "}
        <span className="tag-line">
          <span className="tag-brush">
            <Word i={4}>in</Word> <Word i={5}>one</Word> <Word i={6}>place</Word>
            {brush}
          </span>
        </span>
      </h2>
    </InView>
  );
}

/** "Find the screen closest to you", over the cinema tickets. */
export function CinemaTagline() {
  return (
    <InView as="section" held className="tagline tagline-cinemas">
      <h2>
        <span className="tag-line">
          <Word i={0}>Find</Word> <Word i={1}>the</Word>{" "}
          <Word i={2} className="tag-shine">
            screen
          </Word>
        </span>{" "}
        <span className="tag-line">
          <span className="tag-brush">
            <Word i={3}>closest</Word> <Word i={4}>to</Word> <Word i={5}>you</Word>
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

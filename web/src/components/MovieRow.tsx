"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill } from "../messages/format";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useReveal } from "./useReveal";

/**
 * One themed row on the home and city pages (design.md M19; owner, 2026-12-17): a heading and
 * poster cards in one line that scrolls sideways, snapping to each card. On a phone it is
 * swiped. From 768px, back and on (‹ and ›, turned round in Urdu) beside the heading slide it by
 * about a screen's width with a smooth scroll (none with reduced motion); each is disabled at
 * its end, and both are left out while every card fits. Cards that start off screen fade in as
 * they come into view.
 */
export function MovieRow({
  title,
  action,
  children,
}: {
  title: string;
  /** The button after the arrows (SeeAll). */
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const msg = useMessages();
  const list = useRef<HTMLUListElement>(null);
  const [ends, setEnds] = useState({ start: true, end: false }); // the arrows are in the HTML; hidden once all fits
  useReveal(list, ":scope > li");

  const measure = useCallback(() => {
    const el = list.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const gone = Math.abs(el.scrollLeft); // Urdu rows start at 0 and scroll to negative places
    setEnds({ start: gone <= 1, end: gone >= max - 1 });
  }, []);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      ro?.disconnect();
    };
  }, [measure]);

  const slide = (dir: 1 | -1) => {
    const el = list.current;
    if (!el) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const line = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    el.scrollBy({ left: line * dir * el.clientWidth * 0.85, behavior: still ? "auto" : "smooth" });
  };

  const fits = ends.start && ends.end;
  return (
    <section aria-labelledby={id} className="movie-row">
      <div className="row-head">
        <h2 id={id} className="row-title">
          {title}
        </h2>
        <div className="row-tools">
          {fits ? null : (
            <div className="movie-row-arrows">
              <button
                type="button"
                className="row-arrow"
                aria-label={fill(msg.home.rowBack, { title })}
                aria-controls={`${id}-list`}
                disabled={ends.start}
                onClick={() => slide(-1)}
              >
                <svg
                  className="flip-rtl"
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  aria-hidden="true"
                >
                  <path d="M15 6l-6 6 6 6" />
                </svg>
              </button>
              <button
                type="button"
                className="row-arrow"
                aria-label={fill(msg.home.rowMore, { title })}
                aria-controls={`${id}-list`}
                disabled={ends.end}
                onClick={() => slide(1)}
              >
                <svg
                  className="flip-rtl"
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  aria-hidden="true"
                >
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </button>
            </div>
          )}
          {action}
        </div>
      </div>
      <ul ref={list} id={`${id}-list`} data-grid className="movie-row-list">
        {children}
      </ul>
    </section>
  );
}

"use client";

import { useLayoutEffect, useRef } from "react";

const MOVE: KeyframeAnimationOptions = {
  duration: 240,
  easing: "cubic-bezier(0.22, 1, 0.36, 1)", // --motion-ease
};

/**
 * A row of removable pills that settles smoothly: a new pill grows in, and when one is added or
 * removed the others slide to their new places (also to another line) instead of jumping.
 * Layout offsets are compared from one render to the next. A row whose width changed (the
 * window was resized) is only measured. Reduced motion: no movement.
 */
export function usePillMotion<T extends HTMLElement>() {
  const group = useRef<T>(null);
  const last = useRef({ width: 0, places: new Map<Element, { x: number; y: number }>() });

  useLayoutEffect(() => {
    const before = last.current;
    const places: typeof before.places = new Map();
    const width = group.current?.offsetWidth ?? 0;
    const still =
      typeof Element.prototype.animate !== "function" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    for (const el of (group.current?.children ?? []) as Iterable<HTMLElement>) {
      const to = { x: el.offsetLeft, y: el.offsetTop };
      const from = before.places.get(el);
      places.set(el, to);
      if (still) continue;
      if (!from) el.animate([{ opacity: 0, transform: "scale(0.85)" }, {}], MOVE);
      else if (width === before.width && (from.x !== to.x || from.y !== to.y))
        el.animate([{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, {}], MOVE);
    }
    last.current = { width, places };
  });

  return group;
}

"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * The sliding fill of a pill group (owner, 2026-12-17): instead of each chosen pill drawing
 * its own fill, one shape (`.glider`, the group's first child) sits behind the pills and
 * slides to the chosen one, taking its size and corners: the day strip, the genre row, the
 * filter sheet's groups and the date list. The nav's tabs do the same in CSS alone (equal
 * columns); these pills differ in width and wrap, so their place is measured here.
 *
 * Geometry comes from `offsetLeft`/`offsetTop` (layout, not the screen), so it is right
 * inside a dialog that is still scaled by its opening motion, and inside a row that scrolls
 * (the glider scrolls with the pills). It is measured after every render and whenever the
 * group changes size (a dialog opening, a font loading, the window resizing); only the
 * first placement is without motion. Until it is placed, and without JavaScript, the chosen
 * pill keeps its own fill: the CSS hands the fill to the glider only under `[data-glide]`.
 * Reduced motion makes the slide instant (the motion tokens are 1ms then).
 *
 * `selector` finds the chosen pill's visible box inside the group.
 */
export function useGlide<T extends HTMLElement>(selector: string) {
  const group = useRef<T>(null);
  const place = useRef<() => void>(() => undefined);

  useLayoutEffect(() => {
    place.current = () => {
      const box = group.current;
      const glider = box?.querySelector<HTMLElement>(":scope > .glider");
      if (!box || !glider) return;
      const target = box.querySelector<HTMLElement>(selector);
      if (!target || target.offsetWidth === 0) {
        box.removeAttribute("data-glide-on");
        return;
      }
      let x = 0;
      let y = 0;
      for (let el: HTMLElement | null = target; el && el !== box;) {
        x += el.offsetLeft;
        y += el.offsetTop;
        const parent = el.offsetParent as HTMLElement | null;
        // An offsetParent outside the group means the group is not positioned: stop there.
        if (parent && !box.contains(parent) && parent !== box) return;
        el = parent;
      }
      glider.style.transform = `translate(${x}px, ${y}px)`;
      glider.style.width = `${target.offsetWidth}px`;
      glider.style.height = `${target.offsetHeight}px`;
      glider.style.borderRadius = getComputedStyle(target).borderTopLeftRadius;
      box.setAttribute("data-glide-on", "");
      if (!box.hasAttribute("data-glide")) {
        box.setAttribute("data-glide", "");
        // Slide from the next change on, not from nowhere to the first place.
        requestAnimationFrame(() => box.setAttribute("data-glide-ready", ""));
      }
    };
    place.current();
  });

  useEffect(() => {
    const box = group.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => place.current());
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return group;
}

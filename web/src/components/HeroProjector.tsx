"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Stage } from "./projector/stage";

/** The projector is drawn from this width (globals.css, `.projector`). */
const WIDE = "(min-width: 761px)";

/**
 * The vintage projector under the hero's bottom end corner (design.md §0.6, M22): decoration,
 * hidden from assistive technology. Nothing of it loads with the page. Once the page has
 * loaded and is idle, on a wide enough screen, it fetches its code (and three.js, in a
 * worker); a phone never does. Not in automated browsers, like the intro (Intro.tsx), so other
 * specs do not pay for a software-drawn 3D scene; e2e/projector.spec.ts turns it on.
 */
export function HeroProjector({
  hero,
  card,
  slide,
}: {
  hero: RefObject<HTMLElement | null>;
  card: RefObject<HTMLElement | null>;
  /** The slide on show; a change dims the light for a moment. */
  slide: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);

  useEffect(() => {
    if (navigator.webdriver || typeof IntersectionObserver === "undefined") return;
    const wide = matchMedia(WIDE);
    let gone = false;
    let asked = false;
    let idle = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      if (gone || asked || !wide.matches) return;
      asked = true;
      try {
        const { startStage } = await import("./projector/stage");
        if (!gone && hero.current && card.current && box.current)
          stage.current = startStage(hero.current, card.current, box.current);
      } catch {
        // No projector: it is decoration.
      }
    };
    const whenIdle = () => {
      // Not under the opening intro: it has the screen, and the machine, to itself.
      if (document.documentElement.hasAttribute("data-intro")) {
        timer = setTimeout(whenIdle, 300);
        return;
      }
      if (typeof requestIdleCallback === "function")
        idle = requestIdleCallback(() => void load(), { timeout: 2500 });
      else timer = setTimeout(() => void load(), 400);
    };
    if (document.readyState === "complete") whenIdle();
    else window.addEventListener("load", whenIdle, { once: true });
    wide.addEventListener("change", load);
    return () => {
      gone = true;
      window.removeEventListener("load", whenIdle);
      wide.removeEventListener("change", load);
      if (idle) cancelIdleCallback(idle);
      clearTimeout(timer);
      stage.current?.stop();
      stage.current = null;
    };
  }, [hero, card]);

  const last = useRef(slide);
  useEffect(() => {
    if (last.current === slide) return;
    last.current = slide;
    stage.current?.change();
  }, [slide]);

  return <div ref={box} className="projector" data-state="off" aria-hidden="true" />;
}

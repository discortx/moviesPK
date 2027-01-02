/**
 * The moving parts of the site nav (design.md §0.6, M31; SiteNav.tsx; globals.css "Site nav"):
 * the projector beam behind the tabs, and the bar opening up for Search. Both only move
 * transforms and opacity, worked out beforehand and played by the browser, so they stay smooth
 * while the page is busy. At rest neither leaves anything behind: the stylesheet alone draws the
 * bar, so it is right before this runs and without it.
 */

const calm = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ----- The beam's colour ----- */

/** The light of the movie on show, by its first genre; any other page has the warm lamp. */
const LIGHT: Record<string, string> = {
  "science-fiction": "#b9e6a4",
  adventure: "#ffc067",
  action: "#ffc067",
  animation: "#d9b8ff",
  fantasy: "#d9b8ff",
  horror: "#ffa794",
  romance: "#ffb8cf",
  thriller: "#a9d4ff",
  mystery: "#a9d4ff",
  crime: "#a9d4ff",
};
const WARM = "#ffd58a";

/** Cross-fades the beam to a genre's light. Null: the warm lamp. */
export function tintBeam(genre: string | null | undefined) {
  const color = (genre && LIGHT[genre]) || WARM;
  const header = document.querySelector<HTMLElement>(".site-header");
  const [a, b] = document.querySelectorAll<HTMLElement>(".nav-glow");
  if (!header || !a || !b) return;
  const [on, off] = a.hasAttribute("data-on") ? [a, b] : [b, a];
  if ((on.style.getPropertyValue("--beam") || WARM) === color) return;
  off.style.setProperty("--beam", color);
  header.style.setProperty("--beam", color);
  on.removeAttribute("data-on");
  off.setAttribute("data-on", "");
}

/* ----- The beam's swing ----- */

/** Milliseconds between two worked-out positions. */
const FRAME = 16;
/** The middle of each tab, in widths of the beam: "Coming soon" is 1.42 wide (globals.css). */
const SPOTS = [0, 1, 2, 3.21];

/** `x`: the beam's place in tabs (0: the first); `v`: its speed. */
interface Swing {
  x: number;
  v: number;
}

export interface Beam {
  /** The current tab's index, or -1 when the page has no tab. */
  rest: (index: number) => void;
  stop: () => void;
}

/**
 * The beam glides to the tab under the pointer or the keyboard focus, and back to the current
 * one. A light spring: how fast it moves decides how far it leans. The tabs are fixed shares of
 * their row, so a place is a number of beams ({@link SPOTS}) and nothing has to be measured again
 * when the window changes.
 */
export function createBeam(tabs: HTMLElement): Beam {
  const beam = tabs.querySelector<HTMLElement>(".nav-beam");
  const links = [...tabs.querySelectorAll<HTMLElement>("a")];
  let current = -1;
  let path: Swing[] = [];
  let swing: Animation | null = null;

  const place = ({ x, v }: Swing) => {
    const dir = getComputedStyle(tabs).direction === "rtl" ? -1 : 1;
    const lean = Math.max(-24, Math.min(24, v * (links[0]?.offsetWidth ?? 0) * 0.022));
    return { transform: `translateX(${dir * x * 100}%) skewX(${dir * lean}deg)` };
  };
  const aim = (to: number) => {
    links.forEach((a, i) => a.toggleAttribute("data-lit", i === to));
    tabs.toggleAttribute("data-lit", to >= 0);
    // No tab to light: it goes out where it is.
    if (to < 0 || !beam?.animate) return;
    const at = path[Math.min(path.length - 1, Math.round(Number(swing?.currentTime ?? 0) / FRAME))];
    const spot = SPOTS[to] ?? to;
    const end = { x: spot, v: 0 };
    if (!at || calm()) path = [end];
    else {
      const p = { ...at };
      path = [at];
      while (path.length < 120) {
        for (let i = 0; i < 4; i++) {
          p.v += (170 * (spot - p.x) - 21 * p.v) * 0.004;
          p.x += p.v * 0.004;
        }
        if (Math.abs(spot - p.x) < 0.002 && Math.abs(p.v) < 0.02) break;
        path.push({ ...p });
      }
      path.push(end);
    }
    swing?.cancel();
    const frames = path.map(place);
    swing = beam.animate(frames.length > 1 ? frames : [frames[0]!, frames[0]!], {
      duration: Math.max(1, (path.length - 1) * FRAME),
      fill: "both",
    });
  };
  const home = () => {
    const focused = links.findIndex((a) => a === document.activeElement);
    aim(focused >= 0 && links[focused]!.matches(":focus-visible") ? focused : current);
  };
  const index = (e: Event) => links.findIndex((a) => a.contains(e.target as Node));
  const over = (e: PointerEvent) => {
    const i = index(e);
    if (e.pointerType !== "touch" && i >= 0) aim(i);
  };
  const focus = (e: FocusEvent) => {
    const i = index(e);
    if (i >= 0 && links[i]!.matches(":focus-visible")) aim(i);
  };
  const blur = (e: FocusEvent) => {
    if (!tabs.contains(e.relatedTarget as Node | null)) aim(current);
  };
  tabs.addEventListener("pointerover", over);
  tabs.addEventListener("pointerleave", home);
  tabs.addEventListener("focusin", focus);
  tabs.addEventListener("focusout", blur);
  return {
    rest(i) {
      current = i;
      // The first time it is already there (globals.css); from no tab, it lights up in place.
      if (!tabs.hasAttribute("data-lit")) path = [];
      aim(i);
    },
    stop() {
      swing?.cancel();
      tabs.removeEventListener("pointerover", over);
      tabs.removeEventListener("pointerleave", home);
      tabs.removeEventListener("focusin", focus);
      tabs.removeEventListener("focusout", blur);
    },
  };
}

/* ----- Search opening the bar ----- */

const OPEN: KeyframeAnimationOptions = {
  duration: 480,
  easing: "cubic-bezier(0.32, 0.72, 0, 1)",
  fill: "both",
};
/** A softer start: the list and the text go first. */
const SHUT: KeyframeAnimationOptions = {
  duration: 420,
  easing: "cubic-bezier(0.4, 0, 0.1, 1)",
  fill: "both",
};

interface Part {
  el: HTMLElement;
  /** How it looks in the wide layout while Search is shut. */
  shut: Keyframe;
  /** The same, open; by default simply in its place. */
  wide?: Keyframe;
  /** It leaves the row while Search is open: it fades, and cannot be reached. */
  folds?: true;
}

export interface Opening {
  slide: (open: boolean) => void;
  /** Ends whatever is moving, with Search shut. */
  settle: () => void;
}

/**
 * Search pushes the rest of the bar aside, and the bar grows to hold it. Opening jumps straight to
 * the wide layout (`data-wide`), then every part slides from where it was to where it now is;
 * closing plays that backwards and only then drops the wide layout. A press halfway carries on
 * from where things are. `done`: Search is shut and out of sight.
 */
export function createOpening(header: HTMLElement, done: () => void): Opening {
  const find = (css: string) => header.querySelector<HTMLElement>(css);
  const all = (css: string) => [...header.querySelectorAll<HTMLElement>(css)];
  const box = (el: Element) => el.getBoundingClientRect();
  let parts: Part[] = [];
  let moving: Animation[] = [];

  const settle = () => {
    const was = moving;
    moving = [];
    for (const a of was) a.cancel();
    for (const p of parts) if (p.folds) p.el.inert = false;
    parts = [];
    header.removeAttribute("data-wide");
    done();
  };

  /** The bar: round ends that slide, and a middle that stretches between them. */
  const barParts = (was: DOMRect, now: DOMRect): Part[] => {
    const [l, m, r] = all(".bar-shape i") as [HTMLElement, HTMLElement, HTMLElement];
    const edge = parseFloat(getComputedStyle(l).width) - 60;
    const dx = was.left - now.left;
    const stretch = (e: number) => ({
      transform: `translateX(${dx}px) scaleX(${Math.max(0, was.width - 2 * e) / (now.width - 2 * e)})`,
    });
    return [
      { el: l, shut: { transform: `translateX(${dx}px)` } },
      { el: m, shut: stretch(edge) },
      { el: find(".bar-shape u")!, shut: stretch(edge - 1) },
      { el: r, shut: { transform: `translateX(${was.right - now.right}px)` } },
      { el: find(".bar-shape b")!, shut: stretch(0) },
    ];
  };
  /** The field: its right end cuts off whatever its left end has not reached yet. */
  const fieldParts = (was: DOMRect, now: DOMRect): Part[] => {
    const left = was.left - now.left;
    const right = was.right - now.right;
    return [
      // Under 900px it also grows to the bar's height.
      { el: find(".field-shape")!, shut: { transform: `scaleY(${was.height / now.height})` } },
      ...all(".field-shape span").flatMap((el) => [
        { el, shut: { transform: `translateX(${right}px)` } },
        {
          el: el.firstElementChild as HTMLElement,
          shut: { transform: `translateX(${left - right}px)` },
        },
      ]),
    ];
  };
  const widen = () => {
    const bar = find(".site-bar")!;
    const field = find(".nav-box")!;
    const glass = find(".nav-search-pill")!;
    const name = find(".nav-wordmark")!;
    const row = all(
      ".nav-menu-btn, .site-brand, .nav-tabs, .nav-search-pill, .nav-end > .lang-switch, .nav-end > .nav-popwrap",
    ).filter((el) => el.offsetWidth);
    const was = [bar, field, ...row].map(box);
    header.setAttribute("data-wide", "");
    const now = [bar, field, ...row].map(box);
    parts = [...barParts(was[0]!, now[0]!), ...fieldParts(was[1]!, now[1]!)];
    // From the edge the row starts at: the mark and name change width, and grow from there.
    const start = getComputedStyle(header).direction === "rtl" ? "right" : "left";
    row.forEach((el, i) => {
      const shut = { transform: `translateX(${was[i + 2]![start] - now[i + 2]![start]}px)` };
      // Out of the row in the wide layout: it fades where it was.
      if (
        el.matches(".nav-menu-btn, .lang-switch, .site-brand, .nav-tabs") &&
        getComputedStyle(el).position === "absolute"
      )
        parts.push({
          el,
          folds: true,
          shut: { ...shut, opacity: 1 },
          wide: { ...shut, opacity: 0 },
        });
      else parts.push({ el, shut });
      // The text rides with the glass.
      if (el === glass) parts.push({ el: find(".nav-field")!, shut });
    });
    if (getComputedStyle(name).position === "absolute")
      parts.push({ el: name, folds: true, shut: { opacity: 1 }, wide: { opacity: 0 } });
  };

  const slide = (open: boolean) => {
    const fresh = !header.hasAttribute("data-wide");
    if (fresh && !open) return;
    if (typeof header.animate !== "function") {
      if (open) header.setAttribute("data-wide", "");
      else settle();
      return;
    }
    if (fresh) widen();
    const from = parts.map(({ el, shut }) => {
      if (fresh) return shut;
      const now = getComputedStyle(el);
      return Object.fromEntries(
        Object.keys(shut).map((k) => [k, now[k as "transform" | "opacity"]]),
      ) as Keyframe;
    });
    for (const a of moving) a.cancel();
    const mine = parts.map(({ el, shut, wide = { transform: "none" }, folds }, i) => {
      if (folds) el.inert = open;
      const fade = { ...SHUT, duration: open ? 90 : 180, delay: open ? 0 : 240 };
      return el.animate([from[i]!, open ? wide : shut], folds ? fade : open ? OPEN : SHUT);
    });
    moving = mine;
    const end = () => {
      if (mine === moving && !open) settle();
    };
    if (calm()) {
      for (const a of mine) a.finish();
      end();
    } else Promise.all(mine.map((a) => a.finished)).then(end, () => undefined);
  };
  return { slide, settle };
}

/**
 * The poster's flight between the poster grid and the movie page (owner, 2026-12-17; design.md
 * §0.6 M18). A copy of the clicked poster's image (already loaded) is laid over the page in a
 * fixed layer that stays while the route changes.
 *
 * - Out (a click in the grid, `flyOut`): the card's poster is held hidden, the other visible
 *   cards step away from it (each pushed out along the line from the clicked card, nearer ones
 *   first) and the rest of the page fades. When the movie page mounts (`MovieFlight`), the
 *   copy flies to its poster's place, then the real poster shows and the copy goes.
 * - Back (`flyBack`, when a grid mounts just after a movie page left): the copy starts at the
 *   movie page's poster and flies into that movie's card; the other cards come back in.
 *
 * Every step has a way out: no movie page within 1.6 s, a poster not loaded, a card off the
 * screen, reduced motion. Then the page simply opens or returns as usual. The copy is
 * aria-hidden and never takes a click. Only transform, opacity and border radius move.
 * The CSP allows the CSSOM (`el.style`), not style attributes in HTML.
 */

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_FLY = "cubic-bezier(0.2, 0.85, 0.25, 1)";
/** How long the poster flies, out and back. */
export const FLY_MS = 560;
const BACK_MS = 520;
/** How long a flight out waits for its movie page. */
const OUT_WAIT_MS = 1600;
/** How soon after a movie page leaves a grid may fly its poster back. */
const BACK_WINDOW_MS = 1500;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Outbound {
  slug: string;
  clone: HTMLImageElement;
  from: Box;
  radius: number;
  li: HTMLElement;
  away: Animation[];
  timer: ReturnType<typeof setTimeout>;
}

interface LastPoster {
  slug: string;
  src: string;
  rect: Box;
  radius: number;
  leftAt: number | null;
}

let outbound: Outbound | null = null;
let lastPoster: LastPoster | null = null;

export const still = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};
const onScreen = (b: Box) => b.w > 0 && b.y + b.h > 0 && b.y < window.innerHeight;
const radiusOf = (el: Element) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Waits for the browser's scroll restore after Back: a jump, then stillness, or no jump at all
 * within 200 ms (at most 600 ms in all).
 */
async function scrollRestored() {
  let last = window.scrollY;
  let still = 0;
  let moved = false;
  for (let i = 0; i < 36; i++) {
    await frame();
    if (window.scrollY !== last) {
      moved = true;
      still = 0;
      last = window.scrollY;
    } else still++;
    if ((moved && still >= 4) || (!moved && i >= 12)) return;
  }
}

/** The element's box once layout and scrolling have settled (two equal frames in a row). */
async function settledBox(el: Element): Promise<Box> {
  let prev = boxOf(el);
  for (let i = 0; i < 15; i++) {
    await frame();
    const b = boxOf(el);
    if (b.x === prev.x && b.y === prev.y && b.w === prev.w && b.h === prev.h) return b;
    prev = b;
  }
  return prev;
}

function place(el: HTMLElement, b: Box, radius: number) {
  el.style.left = `${b.x}px`;
  el.style.top = `${b.y}px`;
  el.style.width = `${b.w}px`;
  el.style.height = `${b.h}px`;
  el.style.borderRadius = `${radius}px`;
}

function makeCopy(src: string, at: Box, radius: number): HTMLImageElement {
  const el = document.createElement("img");
  el.className = "poster-flight";
  el.alt = "";
  el.setAttribute("aria-hidden", "true");
  el.decoding = "sync";
  el.src = src;
  place(el, at, radius);
  document.body.appendChild(el);
  return el;
}

function fadeOut(el: HTMLElement, ms = 160) {
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: EASE, fill: "forwards" })
    .finished.catch(() => {})
    .finally(() => el.remove());
}

/** Flies the copy from `from` to `to`: it sits at `to` and a transform starts it at `from`. */
function fly(copy: HTMLElement, from: Box, to: Box, rFrom: number, rTo: number, ms: number) {
  place(copy, to, rTo);
  const sx = from.w / to.w;
  const sy = from.h / to.h;
  return copy
    .animate(
      [
        {
          transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${sx}, ${sy})`,
          borderRadius: `${rFrom / sx}px / ${rFrom / sy}px`,
        },
        { transform: "none", borderRadius: `${rTo}px` },
      ],
      { duration: ms, easing: EASE_FLY, fill: "forwards" },
    )
    .finished.then(
      () => undefined,
      () => undefined,
    );
}

/** The other cards' offset and delay, away from `center`. */
function awayFrom(center: { x: number; y: number }, b: Box) {
  const dx = b.x + b.w / 2 - center.x;
  const dy = b.y + b.h / 2 - center.y;
  const dist = Math.hypot(dx, dy) || 1;
  return { ax: (dx / dist) * 36, ay: (dy / dist) * 36, delay: Math.min(dist / 12, 120) };
}

const centerOf = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** The visible cards step away from `li`; the rest of the page (inside <main>) fades. */
function recede(li: HTMLElement): Animation[] {
  const anims: Animation[] = [];
  const grid = li.parentElement;
  if (!grid) return anims;
  const center = centerOf(boxOf(li));
  for (const other of Array.from(grid.children) as HTMLElement[]) {
    if (other === li) continue;
    const b = boxOf(other);
    if (!onScreen(b)) continue;
    const { ax, ay, delay } = awayFrom(center, b);
    anims.push(
      other.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: `translate(${ax}px, ${ay}px) scale(0.92)` },
        ],
        { duration: 520, delay, easing: EASE, fill: "forwards" },
      ),
    );
  }
  let node: HTMLElement = grid;
  while (node.parentElement && node.tagName !== "MAIN") {
    for (const sib of Array.from(node.parentElement.children)) {
      if (sib === node || sib.tagName === "SCRIPT") continue;
      anims.push(
        sib.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 240,
          easing: EASE,
          fill: "forwards",
        }),
      );
    }
    node = node.parentElement;
  }
  return anims;
}

function abortOutbound() {
  const o = outbound;
  if (!o) return;
  outbound = null;
  clearTimeout(o.timer);
  for (const a of o.away) a.cancel();
  o.li.removeAttribute("data-flight-hold");
  fadeOut(o.clone);
}

/**
 * A plain click on a card in the grid (the link has started the move): the poster lifts off.
 * Nothing happens with reduced motion or when the poster has not loaded.
 */
export function flyOut(li: HTMLElement, slug: string) {
  const wrap = li.querySelector<HTMLElement>(".movie-card-poster");
  const img = wrap?.querySelector("img");
  if (still() || !wrap || !img || !img.complete || img.naturalWidth === 0) return;
  abortOutbound();
  const from = boxOf(wrap);
  const radius = radiusOf(wrap);
  const clone = makeCopy(img.currentSrc || img.src, from, radius);
  li.setAttribute("data-flight-hold", "");
  outbound = {
    slug,
    clone,
    from,
    radius,
    li,
    away: recede(li),
    timer: setTimeout(abortOutbound, OUT_WAIT_MS),
  };
}

const detailPoster = () => document.querySelector<HTMLElement>(".detail-poster > *");

/** Remembers where the movie page's poster is, for the flight back. */
function track(slug: string) {
  const el = detailPoster();
  if (!el || el.getClientRects().length === 0) return;
  const img = el instanceof HTMLImageElement ? el : null;
  const src = img ? img.currentSrc || img.src : "";
  if (!src) return;
  lastPoster = { slug, src, rect: boxOf(el), radius: radiusOf(el), leftAt: null };
}

/** The movie page has mounted: a flight bound for it lands on its poster. */
async function land(slug: string) {
  const o = outbound;
  if (!o || o.slug !== slug) return;
  outbound = null;
  clearTimeout(o.timer);
  const root = document.documentElement;
  root.setAttribute("data-flight-land", "");
  const target = detailPoster();
  if (!target) {
    root.removeAttribute("data-flight-land");
    fadeOut(o.clone);
    return;
  }
  const to = await settledBox(target);
  if (target instanceof HTMLImageElement)
    await Promise.race([target.decode().catch(() => {}), wait(500)]);
  await fly(o.clone, o.from, to, o.radius, radiusOf(target), FLY_MS);
  // The poster has arrived: its own entrance (the flip) must not start now.
  target.setAttribute("data-flown", "");
  root.removeAttribute("data-flight-land");
  fadeOut(o.clone, 120);
}

/**
 * The movie page's side (MovieFlight.tsx): lands a flight bound for it, and keeps note of its
 * poster's place for the way back. Returns the cleanup for when the page leaves.
 */
export function movieMounted(slug: string): () => void {
  track(slug);
  let raf = 0;
  const onMove = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => track(slug));
  };
  addEventListener("scroll", onMove, { passive: true });
  addEventListener("resize", onMove);
  void land(slug);
  return () => {
    removeEventListener("scroll", onMove);
    removeEventListener("resize", onMove);
    cancelAnimationFrame(raf);
    if (lastPoster?.slug === slug) lastPoster.leftAt = performance.now();
  };
}

/** The other visible cards come back in toward `li`, from where they stepped away. */
function returnOthers(li: HTMLElement): Animation[] {
  const grid = li.parentElement;
  if (!grid) return [];
  const center = centerOf(boxOf(li));
  const done: Animation[] = [];
  for (const other of Array.from(grid.children) as HTMLElement[]) {
    if (other === li) continue;
    const b = boxOf(other);
    if (!onScreen(b)) continue;
    const { ax, ay, delay } = awayFrom(center, b);
    done.push(
      other.animate(
        [
          { opacity: 0, transform: `translate(${ax}px, ${ay}px) scale(0.92)` },
          { opacity: 1, transform: "none" },
        ],
        { duration: 560, delay: 120 + delay, easing: EASE, fill: "both" },
      ),
    );
  }
  return done;
}

/**
 * A poster grid (or the home page's rows, `grid` being their container) has mounted. If a
 * movie page left just now and its movie is in it, its poster flies back into the first card
 * for it. Returns false when there is nothing to fly.
 */
export function flyBack(grid: HTMLElement): boolean {
  const m = lastPoster;
  if (!m || m.leftAt === null || performance.now() - m.leftAt > BACK_WINDOW_MS || still())
    return false;
  lastPoster = null;
  const li = Array.from(grid.querySelectorAll<HTMLElement>("li[data-slug]")).find(
    (el) => el.dataset.slug === m.slug,
  );
  if (!li) return false;
  const root = document.documentElement;
  root.setAttribute("data-flight-back", "");
  li.setAttribute("data-flight-hold", "");
  const copy = makeCopy(m.src, m.rect, m.radius);
  void (async () => {
    const wrap = li.querySelector<HTMLElement>(".movie-card-poster");
    await scrollRestored();
    const to = wrap ? await settledBox(wrap) : null;
    if (!wrap || !to || !onScreen(to)) {
      li.removeAttribute("data-flight-hold");
      root.removeAttribute("data-flight-back");
      fadeOut(copy);
      return;
    }
    const others = returnOthers(li);
    await fly(copy, m.rect, to, m.radius, radiusOf(wrap), BACK_MS);
    li.removeAttribute("data-flight-hold");
    copy.remove();
    li.querySelector("a")?.focus({ preventScroll: true });
    await Promise.all(others.map((a) => a.finished.catch(() => {})));
    // The cards are fully in (each animation holds its end); now hand them back to CSS.
    root.removeAttribute("data-flight-back");
    for (const a of others) a.cancel();
  })();
  return true;
}

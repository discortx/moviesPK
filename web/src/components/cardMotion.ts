/**
 * The cards around a poster as it opens or comes back (design.md §0.6 M18; the owner's design
 * preview). Opening a movie from a card (MovieCard.tsx calls `armRecede` on the click), the
 * other cards on screen step away from it: each moves 36 px straight away from the clicked
 * card, shrinks a little and fades, the nearer ones first, while its poster flies to the movie
 * page. Back from a movie page (`armReturn`, HistoryTransition.tsx) plays it in reverse: the
 * cards come back to their places around the poster as it flies home.
 *
 * It rides on the View Transition React starts for the move: when one starts right after a
 * click or a held Back, the cards on screen get their own transition names (the old page's
 * just before the browser takes its picture, the new page's once React has put it in place),
 * then their pictures are moved through the Web Animations API on
 * `::view-transition-old(...)` or `-new(...)`, and the names come off when it ends. Names are
 * set through the CSSOM (`style-src 'self'` allows that). Nothing moves with reduced motion,
 * and nothing changes in a browser without View Transitions.
 *
 * Back lands on a page that has just been mounted, and a mounted page plays its entrances
 * (globals.css, "Entrances"). A card that comes back around the poster must not also play its
 * own, or the two fade-ins multiply and the page stays empty for half the flight, and the
 * poster arrives tilted by its card's entrance. So the cards of the return (the clicked card and
 * its neighbours) are marked `data-returned`, which turns their entrance off for good.
 *
 * Which card the poster flies from and back to: a movie can have several cards on a page (the
 * top grid and the rows), and only the one the reader clicked may carry the poster's shared
 * name. Each card says where it sits (`data-place`: the grid, a row); a click notes the movie
 * and that place (`flies`; FlightPoster.tsx), so the name is on that one card when the movie page opens and
 * again when Back brings the page back (`returnCard` finds it, scrolled as it was left).
 */

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** How far a card steps away, and the most its start waits (the farthest cards). */
const STEP = 36;
const MAX_DELAY = 120;
/** A click or a Back counts for this long (a slow network can delay the page change); the
 * next transition uses it up either way. */
const FRESH_MS = 10_000;

type Step = { dx: number; dy: number; delay: number };
/** `own`: the clicked card itself (its caption), which stays put and only fades. */
type Named = { el: HTMLElement; name: string; step: Step; own?: boolean };
type Click = {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
};

let recede: { at: number; from: HTMLElement } | null = null;
let returning: { at: number; slug: string } | null = null;

/** Per movie, the place of its card last clicked, and where on screen that card sat. */
const clicked = new Map<string, { place: string; left: number }>();
const listeners = new Set<() => void>();
/** For `useSyncExternalStore`: a click moved some movie's flight to another card. */
export const subscribeFlies = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

/** Notes the card clicked (any plain click, reduced motion too: Back's focus uses it). */
function noteCard(li: HTMLElement) {
  const slug = li.dataset.slug;
  const place = li.dataset.place;
  if (!slug || !place) return;
  const was = clicked.get(slug)?.place;
  clicked.set(slug, { place, left: li.getBoundingClientRect().left });
  if (was !== place) listeners.forEach((cb) => cb());
}

/** Whether this card is the one its poster flies from and back to (the last one clicked). */
export const flies = (slug: string, place: string) =>
  clicked.get(slug)?.place === place && !still(); // reduced motion: nothing flies

/**
 * Back on a page with this movie's cards: the one that was clicked (else its first card), with
 * its row scrolled back so the card is where the reader left it.
 */
export function returnCard(slug: string): HTMLElement | null {
  const cards = [...document.querySelectorAll<HTMLElement>("main li[data-slug]")].filter(
    (li) => li.dataset.slug === slug,
  );
  const noted = clicked.get(slug);
  const li = cards.find((c) => c.dataset.place === noted?.place) ?? cards[0] ?? null;
  const row = li?.parentElement; // its list: a row scrolls sideways
  if (li && noted && row && row.scrollWidth > row.clientWidth) {
    const shift = li.getBoundingClientRect().left - noted.left;
    if (Math.abs(shift) > 1) row.scrollLeft += shift;
  }
  return li;
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const fresh = (at: number) => performance.now() - at < FRESH_MS;

function center(el: Element) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, r };
}
const onScreen = (r: DOMRect) =>
  r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width > 0;

/** Away from `origin`: a {@link STEP} px move and a start that waits with the distance. */
function stepFrom(origin: { x: number; y: number }, li: Element): Step | null {
  const c = center(li);
  if (!onScreen(c.r)) return null;
  const dx = c.x - origin.x;
  const dy = c.y - origin.y;
  const dist = Math.hypot(dx, dy) || 1;
  return { dx: (dx / dist) * STEP, dy: (dy / dist) * STEP, delay: Math.min(dist / 12, MAX_DELAY) };
}

/** The card is back on screen around a flying poster: it skips its own entrance (globals.css). */
const settle = (li: Element) => li.setAttribute("data-returned", "");

/**
 * Names every card on screen, each with its step away from `home`. `home` (the clicked card)
 * is named too, so its caption is its own picture and fades with the poster's flight; left in
 * the page's picture it would show alone while the poster flies and the other cards are away.
 */
function nameCards(home: HTMLElement, prefix: string, owner: symbol): Named[] {
  const origin = center(home);
  const named: Named[] = [];
  home.style.setProperty("view-transition-name", `${prefix}-home`);
  owners.set(home, owner);
  named.push({ el: home, name: `${prefix}-home`, step: { dx: 0, dy: 0, delay: 0 }, own: true });
  document.querySelectorAll<HTMLElement>("main li[data-slug]").forEach((li) => {
    if (li === home) return;
    const step = stepFrom(origin, li);
    if (!step) return;
    const name = `${prefix}-${named.length - 1}`;
    li.style.setProperty("view-transition-name", name);
    if (prefix === "card-back") settle(li);
    owners.set(li, owner);
    named.push({ el: li, name, step });
  });
  return named;
}
/** Takes the names off, unless a later transition has named the card since. */
function unname(named: Named[], owner: symbol) {
  named.forEach(({ el }) => {
    if (owners.get(el) !== owner) return;
    el.style.removeProperty("view-transition-name");
    owners.delete(el);
  });
}
/** Which transition named each card. */
const owners = new WeakMap<HTMLElement, symbol>();

/** A card was clicked (a plain click): its neighbours step away on the move that follows. */
export function armRecede(li: HTMLElement | null, click?: Click) {
  if (!li) return;
  if (
    click &&
    (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey)
  )
    return;
  noteCard(li);
  if (still()) return;
  recede = { at: performance.now(), from: li };
  returning = null;
}

/** Back from this movie's page is about to show the cards again. */
export function armReturn(slug: string) {
  if (still()) return;
  returning = { at: performance.now(), slug };
  recede = null;
}

function animate(pseudo: string, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
  document.documentElement.animate(keyframes, { ...options, pseudoElement: pseudo });
}

type StartArg = Parameters<Document["startViewTransition"]>[0];

/** Wraps `document.startViewTransition` once, so the moves above join React's transition. */
function hook() {
  if (typeof document === "undefined" || typeof document.startViewTransition !== "function") return;
  const start = document.startViewTransition.bind(document);
  document.startViewTransition = ((arg?: StartArg) => {
    const armed = recede && fresh(recede.at) && recede.from.isConnected ? recede : null;
    const coming = returning && fresh(returning.at) ? returning : null;
    recede = null;
    returning = null;
    if (!armed && !coming) return start(arg);

    const owner = Symbol();
    // The old page's cards: named now, before the browser takes its picture.
    const leaving = armed ? nameCards(armed.from, "card-away", owner) : [];
    let arriving: Named[] = [];
    let moved = false;
    const update = typeof arg === "function" ? arg : arg?.update;
    const wrapped = async () => {
      await update?.();
      if (armed) {
        // A transition that did not change the page (a link's pending state, say) keeps the
        // cards where they are (named in both pictures, they stay put) and leaves the click
        // armed for the move that follows.
        moved = !armed.from.isConnected;
        if (!moved) recede = armed;
      }
      if (coming) {
        // The new page is in place (and back at its scroll position): name its cards.
        const home = returnCard(coming.slug);
        if (home && !document.querySelector("[data-movie]")) {
          settle(home);
          arriving = nameCards(home, "card-back", owner);
        } else if (document.querySelector("[data-movie]")) {
          returning = coming; // still on the movie page: wait for the move
        }
      }
    };
    const transition = start(
      typeof arg === "function" || arg === undefined ? wrapped : { ...arg, update: wrapped },
    );
    transition.ready
      .then(() => {
        if (moved)
          leaving.forEach(({ name, step, own }) =>
            animate(
              `::view-transition-old(${name})`,
              [
                { opacity: 1, transform: "none", offset: 0 },
                { opacity: 0, offset: 0.7 },
                {
                  opacity: 0,
                  transform: `translate(${step.dx}px, ${step.dy}px) scale(0.92)`,
                  offset: 1,
                },
              ],
              own
                ? { duration: 200, easing: EASE, fill: "both" }
                : { duration: 520, delay: step.delay, easing: EASE, fill: "both" },
            ),
          );
        arriving.forEach(({ name, step, own }) =>
          animate(
            `::view-transition-new(${name})`,
            [
              {
                opacity: 0,
                transform: `translate(${step.dx}px, ${step.dy}px) scale(0.92)`,
                offset: 0,
              },
              { opacity: 1, offset: 0.6 },
              { opacity: 1, transform: "none", offset: 1 },
            ],
            own
              ? { duration: 260, delay: 300, easing: EASE, fill: "both" } // as the poster lands
              : { duration: 560, delay: 60 + step.delay, easing: EASE, fill: "both" },
          ),
        );
      })
      .catch(() => {});
    transition.finished
      .catch(() => {})
      .finally(() => {
        unname(leaving, owner);
        unname(arriving, owner);
      });
    return transition;
  }) as Document["startViewTransition"];
}
hook();

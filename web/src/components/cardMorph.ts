/**
 * The cinema card's container transform (owner, 2026-12-16): "All N showtimes" lifts the
 * card out of the grid and carries it to the dialog in the centre; closing carries it back.
 * FLIP with the Web Animations API, no library:
 *
 * - First, Last: the card's box and the dialog panel's box (`getBoundingClientRect`).
 * - Invert: the dialog starts translated onto the card and scaled to the card's width, one
 *   scale for both axes so text is never stretched; a clip cuts the panel to the card's
 *   height and corners, so the first frame looks like the card itself.
 * - Play: transform to none and the clip opens, revealing the extra times and Close, over
 *   `--motion-slow` (380ms) with `--motion-ease`. The backdrop fades in with it and the
 *   shadow deepens from flat to the dialog's resting shadow.
 *
 * The card stays in the grid, hidden, while the dialog is open (`data-lifted`), so nothing
 * around it moves. Closing plays the same keyframes in reverse and then shows the card again.
 * With reduced motion, or without `Element.animate`, the dialog simply opens and closes.
 *
 * The filter sheet uses the same motion from its "Filters" button (owner, 2026-12-17): the
 * start corners are the button's, the end corners the panel's own, and the panel's content
 * fades in after the box has started to grow (the button's text is not the panel's).
 */

export const MORPH_MS = 380;
export const MORPH_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** The card's corner radius (globals.css, `.cine-card`). */
const CARD_RADIUS = 24;
/** The dialog's resting shadow (globals.css, `.cine-dialog`) and a flat start. */
// Use the Dark Olive channels directly so Web Animations interpolates the shadow in sRGB.
const SHADOW_ON = "drop-shadow(0 25px 25px rgb(52 57 43 / 0.85))";
const SHADOW_OFF = "drop-shadow(0 0 0 rgb(52 57 43 / 0))";

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MorphFrames {
  dialog: Keyframe[];
  panel: Keyframe[];
}

/**
 * The keyframes that carry the dialog from the card's box (`from`) to its own (`to`).
 * `fromRadius` is the start element's corner radius in px (the card's by default); `toRadius`
 * the panel's own `border-radius` (e.g. "20px 20px 0px 0px"), else the start radius.
 */
export function morphFrames(
  from: Box,
  to: Box,
  fromRadius = CARD_RADIUS,
  toRadius?: string,
): MorphFrames {
  const scale = to.width > 0 ? from.width / to.width : 1;
  // How much of the panel's bottom to hide so the scaled panel is as tall as the card.
  const hidden = Math.max(0, to.height - from.height / scale);
  const radius = Math.min(fromRadius, from.height / 2) / scale;
  return {
    dialog: [
      {
        transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scale})`,
        filter: SHADOW_OFF,
      },
      { transform: "none", filter: SHADOW_ON },
    ],
    panel: [
      { clipPath: `inset(0px 0px ${hidden}px 0px round ${radius}px)` },
      { clipPath: `inset(0px 0px 0px 0px round ${toRadius ?? `${radius}px`})` },
    ],
  };
}

export function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Whether the morph can run: `Element.animate` exists and motion is not reduced. */
export function canMorph(el: Element | null): el is Element {
  return el !== null && typeof el.animate === "function" && !reducedMotion();
}

/**
 * Plays the morph on the dialog, its panel and its backdrop: forward to open, reverse to
 * close. Resolves when every part has finished (or was cancelled).
 */
export function playMorph(
  dialog: HTMLElement,
  panel: HTMLElement,
  frames: MorphFrames,
  direction: "normal" | "reverse",
  /** Content that fades in once the box has started to grow (and out first on close). */
  fade?: HTMLElement | null,
): Promise<void> {
  const timing: KeyframeAnimationOptions = {
    duration: MORPH_MS,
    easing: MORPH_EASE,
    direction,
    fill: "both",
  };
  const parts = [
    // `transform-origin: top left` is set on `.cine-dialog` and `.sheet` in globals.css.
    dialog.animate(frames.dialog, timing),
    panel.animate(frames.panel, timing),
  ];
  if (fade)
    parts.push(fade.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], timing));
  try {
    // The dim backdrop fades with the move (`::backdrop`; skipped where unsupported).
    parts.push(
      dialog.animate([{ opacity: 0 }, { opacity: 1 }], { ...timing, pseudoElement: "::backdrop" }),
    );
  } catch {
    // An engine without pseudo-element animations: the backdrop just appears.
  }
  return Promise.all(parts.map((a) => a.finished.catch(() => undefined))).then(() => {
    // Hand control back to the stylesheet; the last frame equals the resting style.
    for (const a of parts) a.cancel();
  });
}

/**
 * Stops a morph mid-way (closing while it opens), so the next one measures the real boxes.
 * `subtree` takes in the panel and the backdrop too.
 */
export function stopMorph(dialog: HTMLElement): void {
  if (typeof dialog.getAnimations !== "function") return;
  for (const a of dialog.getAnimations({ subtree: true })) a.cancel();
}

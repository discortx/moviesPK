import { MARK_HEIGHT, MARK_NAME, MARK_SRC, MARK_WIDTH } from "./mark.generated";

/**
 * Wadi footer art (GR-UI-7): the arm's name in Climate Crisis rising from behind
 * the shared ridge. A static SVG made by `wadi-mark.mjs` (colours baked in),
 * loaded as a lazy <img>: no web font, no path data in the page HTML, cached
 * across pages, and the intrinsic size reserves its box (no layout shift).
 * Alt text is the wordmark's own text (`MARK_NAME`), never `alt=""`.
 *
 * Copy to src/components/wadi/WadiFooterMark.tsx. Do not inline the SVG.
 */
export default function WadiFooterMark({ className = "" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static decorative SVG; next/image adds nothing here
    <img
      className={`w-foot-art ${className}`}
      src={MARK_SRC}
      width={MARK_WIDTH}
      height={MARK_HEIGHT}
      alt={MARK_NAME}
      loading="lazy"
      decoding="async"
    />
  );
}

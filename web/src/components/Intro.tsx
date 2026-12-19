import { SITE_NAME } from "../lib/site";

/**
 * The opening animation (owner, 2026-12-17): the site's name lights up letter by letter
 * inside a frame of chasing marquee bulbs, a film-reel ring turns under it, a gold shine runs
 * through the name, then an iris opens from the centre onto the page. About 1.9 s, pure CSS
 * (globals.css, "Intro"); there is no skip (owner).
 *
 * It plays on the first load of a visit (owner, 2026-12-19; on every full page load from
 * 2026-12-17 until then): the first page a browser tab opens, however it was reached (a
 * link, a typed address, a bookmark). A refresh, a Back, or a move to another page inside the
 * site does not play it again; a new tab or window does. The page loads and paints
 * underneath the whole time; the intro only covers it, so it never delays the content. The
 * inline script (CSP allows inline scripts, not inline styles) decides before the first
 * paint: it plays only when this tab has not seen it, motion is not reduced, and the browser
 * is not automated (tests turn it on themselves). The tab's `sessionStorage` remembers it;
 * where that is not available the intro plays on every load rather than never. It sets `data-intro` on <html>, which shows
 * the overlay, and removes it when the iris has opened. It also sets `data-enter-late`, which
 * holds the page's entrances (globals.css, "Entrances") until the iris opens; that one is
 * removed once they have played. Without JavaScript nothing plays.
 * The overlay is hidden from assistive technology.
 */
/** The `sessionStorage` key that marks a tab as having seen the intro. */
export const INTRO_KEY = "ckw-intro";
/** The intro's length (the iris ends here); a fallback timer removes it a little later. */
export const INTRO_MS = 1900;

const BULBS = 16;

const script = `(function(){try{var d=document.documentElement;if(navigator.webdriver||matchMedia("(prefers-reduced-motion: reduce)").matches)return;try{if(sessionStorage.getItem("${INTRO_KEY}"))return;sessionStorage.setItem("${INTRO_KEY}","1")}catch(e){}d.setAttribute("data-intro","");d.setAttribute("data-enter-late","");setTimeout(function(){d.removeAttribute("data-enter-late")},${INTRO_MS + 1800});var done=function(){d.removeAttribute("data-intro")};setTimeout(done,${INTRO_MS + 700});var el=document.getElementById("intro");if(el)el.addEventListener("animationend",function(e){if(e.target===el)done()})}catch(e){}})();`;

export function Intro() {
  const bulbs = Array.from({ length: BULBS }, (_, i) => <span key={i} className="intro-bulb" />);
  return (
    <>
      <div id="intro" className="intro" aria-hidden="true">
        <div className="intro-stage">
          <div className="intro-marquee">
            <div className="intro-bulbs">{bulbs}</div>
            <p className="intro-word">
              {[...SITE_NAME].map((ch, i) => (
                <span key={i} className={ch === " " ? "intro-gap" : undefined}>
                  {ch === " " ? " " : ch}
                </span>
              ))}
            </p>
            <div className="intro-bulbs">{bulbs}</div>
          </div>
          <div className="intro-reel" />
        </div>
        <div className="intro-ring" />
      </div>
      <script dangerouslySetInnerHTML={{ __html: script }} />
    </>
  );
}

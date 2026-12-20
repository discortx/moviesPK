import WadiFooterMark from "./WadiFooterMark";

/**
 * The shared Wadi footer strip (GR-UI-7): the arm's wordmark behind the shared
 * ridge, with the credits line on the ridge ground (below the art on phones).
 * Put it last inside your own <footer>; everything above it is your design
 * (GR-UI-4), as long as it has the GR-UI-3 links.
 *
 * Fixed: the structure, order and wording pattern of the credits line, and the
 * network link (`networkLabel`) in the accent colour (--w-accent), the same
 * colour as the wordmark. Free: the credits text colour (--w-foot-credits).
 *
 * Copy to src/components/wadi/WadiFooterStrip.tsx. Pass translated `madeBy`
 * text on Urdu pages (GR-LN-1); the name stays in Latin script, and the name, host
 * and network link stay LTR.
 */
export default function WadiFooterStrip({
  armName,
  siteHost,
  madeBy,
  networkUrl,
  networkLabel,
}: {
  /** The strip name "[Subdomain] ki Wadi", e.g. "Tekken ki Wadi" — the same name passed to
   *  wadi-mark.mjs --name. Never translated: not your i18n site name (GR-UI-7). */
  armName: string;
  /** e.g. "internet.wadi.pk" */
  siteHost: string;
  /** e.g. "For Pakistanis by Pakistanis" (translated on Urdu pages) */
  madeBy: string;
  /** e.g. "https://wadi.pk" */
  networkUrl: string;
  /** e.g. "WADI.PK" */
  networkLabel: string;
}) {
  return (
    <div className="w-foot-mark">
      <WadiFooterMark />
      <div className="w-foot-wrap w-foot-credits">
        <p dir="ltr">
          © {new Date().getFullYear()} {armName} <span className="w-foot-sep">|</span> {siteHost}
        </p>
        <p>
          {madeBy} <span className="w-foot-sep">|</span>{" "}
          <a href={networkUrl} className="w-foot-wadi" dir="ltr">
            {networkLabel}
          </a>
        </p>
      </div>
    </div>
  );
}

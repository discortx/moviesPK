/** The one set of terms for every Wadi site (rulebook GR-PV-5); /terms adds to it. */
export const WADI_TERMS_URL = "https://auth.wadi.pk/terms";

/**
 * The other launched Wadi sites, for the About page's "More from Wadi" block (rulebook
 * GR-UI-8). The list follows `arms/registry.csv` in the rulebook repo (commit 663dd0a): add or
 * remove a site when its status there becomes or stops being `launched`; never list this site.
 * The names are fixed ("[Subdomain] ki Wadi", Latin script); the descriptions are ours.
 */
export interface WadiSite {
  name: string;
  url: string;
  /** The key of its description in the page texts (`about.more.sites`). */
  key: "mobile" | "tekken" | "internet";
}

export const WADI_SITES: WadiSite[] = [
  {
    name: "Mobile ki Wadi",
    url: "https://mobile.wadi.pk/",
    key: "mobile",
  },
  {
    name: "Tekken ki Wadi",
    url: "https://tekken.wadi.pk/",
    key: "tekken",
  },
  {
    name: "Internet ki Wadi",
    url: "https://internet.wadi.pk/",
    key: "internet",
  },
];

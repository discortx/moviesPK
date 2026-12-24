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
  about: string;
}

export const WADI_SITES: WadiSite[] = [
  {
    name: "Mobile ki Wadi",
    url: "https://mobile.wadi.pk/",
    about: "Smartphone prices, specs and benchmarks for buyers in Pakistan.",
  },
  {
    name: "Tekken ki Wadi",
    url: "https://tekken.wadi.pk/",
    about: "Pakistan's Tekken players, with their matches and results.",
  },
  {
    name: "Internet ki Wadi",
    url: "https://internet.wadi.pk/",
    about: "Internet providers in Pakistan, compared by area, with reviews.",
  },
];

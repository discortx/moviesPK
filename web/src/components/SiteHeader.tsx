import { SiteNav } from "./SiteNav";

/**
 * Site header (figma-redesign-plan.md, PR 2): {@link SiteNav}, server-rendered, so its links
 * and the search form (a plain GET to /search) work without JavaScript. Only the city and
 * More menus need scripting, so they are hidden when it is off (`@media (scripting: none)` in
 * globals.css; an inline `<noscript><style>` is blocked by the CSP, audit F-017); the footer
 * has the same links. `languages`: whether the site has its Urdu pages, so the switch shows.
 */
export function SiteHeader({ languages }: { languages: boolean }) {
  return <SiteNav languages={languages} />;
}

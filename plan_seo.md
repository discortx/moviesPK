# SEO plan: Cinema Ki Wadi

Status: draft for the owner, 2026-12-13. It is a plan only: it changes no code or config. The stale doc text it found (§7) was fixed on the same branch.

Sources used:
- this repo at `main` e5fa507 (after #334);
- the live site `https://cinema.wadi.pk`, fetched 2026-12-13 with `curl` (HTML, headers, `sitemap.xml`, `robots.txt`);
- Google, Bing and Vercel documentation (linked where used).

Anything not checked against one of those is marked **assumption**.

---

## 1. Summary

**Goal.** Rank as well as realistically possible in Google and Bing for people in Pakistan who look for showtimes:
- by city ("movies in Lahore today");
- by cinema ("Cinepax Packages Mall timings");
- by movie ("<film> showtimes Lahore");
- and by our name.

**What is realistic.**
- **Brand searches:** a new subdomain with no backlinks should be indexed within days to a few weeks and should rank for its own name. Google gives no timeline: "Crawling can take anywhere from a few days to a few weeks" ([ask-google-to-recrawl](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)).
- **Cinema-name and "<city> cinema timings" searches:** first-page positions are possible after some months, because the pages that come up today are news articles, property-portal blogs and directories, not live showtime pages (§9 R10). This rests on a non-Google, non-Pakistan search tool, so it is unverified on google.com.pk.
- **Head terms against the cinema chains' own sites:** likely to stay behind them for "Cinepax showtimes" and similar searches.
- **No position is guaranteed.** We control the HTML, the speed, the structured data and honest freshness. We don't control links, Google's choices or competitors.

**Five most important actions.**

1. **Make the movie page's showtimes visible to Google (SEO-05).** Today they load in the browser from `/api/v1/...`, and `robots.txt` disallows `/api/`. So Google's renderer can't fetch them, and the movie page's HTML has no cinema links (checked live: 0 `/cinemas/` links). To Google the page is a title, a poster and the TMDB synopsis that every film site has.
2. **Search Console and Bing Webmaster Tools, with the sitemap submitted (SEO-01, SEO-02).** These are free, take about 30 minutes, and are our only measurement because analytics is off.
3. **Titles and descriptions built from our own data (SEO-13).** Use the words Pakistanis actually type ("timings", "today", the city name, the cinema name). Stop using the TMDB synopsis as the movie page's meta description.
4. **Decide what happens to pages of movies that stopped showing (SEO-06, SEO-07).** Today they stay 200 and indexable for ever. After the 90-day purge they lose their poster and synopsis but stay indexable, which creates a growing pile of thin pages.
5. **Add `WebSite` markup with the site name, and keep `og:site_name` on every page (SEO-15, SEO-18).** Without these, Google may show "wadi.pk" or a wrong name in results.

---

## 2. Current state (what the site does today)

| Area | State | Where |
|---|---|---|
| Host | `https://cinema.wadi.pk` serves the site. The CNAME is DNS-only: the response comes from Vercel's IPs with `Server: Vercel` and no Cloudflare proxy. `moviespk-web.vercel.app` answers 404 (domain removed by the owner on 2026-12-13). | live check |
| Site URL | `siteUrl()` uses `NEXT_PUBLIC_SITE_URL`, then `VERCEL_PROJECT_PRODUCTION_URL`, then localhost. It is the only reader of `NEXT_PUBLIC_SITE_URL`. | `web/src/lib/seo.ts:20-25` |
| Root metadata | `metadataBase`; title template `"%s · Cinema Ki Wadi"`; OG `siteName` and `locale: en_PK`; `twitter: summary`; `<html lang="en">`. | `web/src/app/layout.tsx:23-27, 43` |
| Titles | Home: "Cinema Ki Wadi · Showtimes at cinemas in Pakistan". City: "Movies in Lahore · Cinema Ki Wadi". Movie: "Aag Lagay Basti Mein (2026) · Cinema Ki Wadi". Cinema: "CineGold Plex Bahria Town Islamabad · Cinema Ki Wadi". | live HTML |
| Descriptions | Home and city: own template. **Movie: the first 160 characters of the TMDB synopsis.** Cinema: "Showtimes at {name}, {address}." | `app/movies/[slug]/page.tsx:40-55` |
| Canonicals | Every indexable page has an absolute canonical on `cinema.wadi.pk`. Query-string variants (`?date=`, `?genre=`, `?city=`) serve the same HTML with the path-only canonical. | live HTML |
| noindex | `/near-me`, `/search` (noindex, follow); 404 and error pages (noindex). | `app/near-me/page.tsx:9`, `app/search/page.tsx:10`, `app/not-found.tsx:7-10` |
| Status codes | Unknown city, movie or cinema → 404. Trailing slash → 308 to the no-slash URL. | live check |
| Sitemap | 60 URLs: home, 11 cities, 24 cinemas, 24 movies showing today. `changefreq` and `priority` are set. There is **no `lastmod`**. `/about` is not listed. Revalidates hourly. | `app/sitemap.ts`, live `sitemap.xml` |
| robots.txt | Allows `/`; disallows `/api/` and `/e2e/`; lists the sitemap at the new host. | `app/robots.ts:9-12` |
| JSON-LD | Movie page: `Movie` (name, url, alternateName in Urdu, description, image; no `@id`; genre as internal slugs). Cinema page: `MovieTheater` (PostalAddress with street and country only, geo, telephone, sameAs) plus up to 60 `ScreeningEvent`s with `Offer` (url only). **None** on home or city pages. No `WebSite`, `Organization`, `BreadcrumbList` or `ItemList`. | `web/src/lib/seo.ts:62-139` |
| Open Graph | Movie: title, description, `og:image` (w342 WebP poster on workers.dev), twitter card. City and cinema: title and url only. **Pages that set their own `openGraph` lose the root `og:site_name` and `og:locale`** (live HTML of movie, city and cinema pages: no `og:site_name`). No OG image except movie posters. | live HTML |
| Headings | City and home: up to 5 hero slide titles as `<h2>` **before** the `<h1>` "Now showing in Lahore". Movie: H1 title, H2 "Showtimes in all cities". Cinema: H1 name, H2 "Showtimes", H3 movie titles. | `components/Hero.tsx:247`, `components/LocationBar.tsx:46` |
| Server HTML links | City page: 22 movie links, 8 cinema links, 15 city links. Cinema page: 4 movie links. **Movie page: 0 cinema links, 0 movie links**: showtimes come from `useQuery` in the browser. The cinema page names its city as plain text, not a link. | live HTML; `components/MovieShowtimes.tsx:109-130` |
| Alt text | Posters: "Poster: {title}". Backdrops: `alt=""` (decorative). | `components/Poster.tsx:58`, `components/BackdropPicture.tsx:14` |
| Freshness | "Showtimes updated {time} PKT" in a `<time>` element on city, home and cinema pages. A stale note appears after 6 h. "All times are PKT." ISR is 300 s for city and cinema pages and 3600 s for movie pages. | `components/LocationBar.tsx:55-57`, `components/StaleNote.tsx` |
| Pagination | City grid shows 12 cards, then a client-side "Show more" button (no URL). | `components/MovieGrid.tsx:13-14` |
| Past movies | `/api/v1/movies/:slug` answers 200 for any movie ever stored. The movie page stays 200 and indexable with no "not showing" state. After 90 days without a show, maintenance strips poster, synopsis and genres. `nowShowing` is never set to false. | `api/src/routes/movies.ts:163-171`, `scraper/.../pipeline/maintenance.py:3-10` |
| Icons | `favicon.ico` with 48, 32 and 16 px images. No `icon.png`, `apple-icon`, manifest or default OG image. | `web/src/app/favicon.ico` |
| Verification | No Search Console or Bing verification. **Assumption:** none set up by DNS either. | live HTML |
| Speed | Production mobile LCP on `/` and `/lahore` was about 3.4 s on 2026-12-12 (`docs/performance.md:388-456`). After the w640 phone backdrop (#325) it was about 3.3 s simulated and 3.1 s devtools-throttled. Those post-#325 numbers come from the F-007 work and are not yet in `docs/performance.md`. CLS 0 locally. No field (CrUX) data: too little traffic. JS on `/` is about 170-174 KB gzipped (budget 200 KB). | `docs/performance.md` |
| Lighthouse CI | Only `/`, against the mock API: LCP ≤ 2,500 ms and script ≤ 200 KB. | `web/lighthouserc.json`, `.github/workflows/ci-web.yml:85-89` |
| Language | English UI; Urdu original titles shown with `lang="und" dir="auto"`. No i18n or hreflang. | `app/movies/[slug]/page.tsx:101` |

---

## 3. Domain change impact

Most of the switch is already done (PR #333, ADR-0011, OD12 and OD13). The table shows what each item needed and its state on 2026-12-13.

| Item | What it needed | State |
|---|---|---|
| Vercel domain | `cinema.wadi.pk` added to project `moviespk-web`. | Done, serving 200 |
| DNS | One `CNAME cinema → <Vercel target>` at `wadi.pk`'s DNS host. The owner controls it. `wadi.pk` uses **Cloudflare nameservers** (`christina`/`otto.ns.cloudflare.com`, checked 2026-12-13), so the record lives in a Cloudflare DNS zone. It must stay **DNS-only (grey cloud)**: proxying would put Cloudflare's CDN in front of the site, which OD10 forbids and Vercel advises against. | Done, DNS-only. The zone is on the owner's **personal** Cloudflare account, separate from the project's (owner, 2026-12-13). OD12, ADR-0011 and `docs/infrastructure.md` now say so. |
| `NEXT_PUBLIC_SITE_URL` | Production = `https://cinema.wadi.pk`. | Done (`docs/infrastructure.md:62`) |
| Canonicals, sitemap, robots, JSON-LD, OG URLs | All built from `siteUrl()`. | Done: every live URL checked uses the new host |
| Old host | The brief asked for a 301 from `moviespk-web.vercel.app`. The owner **removed** the domain instead, so it now answers 404. With the domain gone, a redirect is only possible by adding it back (Settings → Domains → "Redirect to", free on Hobby per [Vercel docs](https://vercel.com/docs/domains/working-with-domains/deploying-and-redirecting); the docs don't say whether this works for the `vercel.app` name). The site was never announced (`docs/launch.md:4-5`), so few or no links point at the old host (**assumption**: unchecked until Search Console exists). Old-host URLs in Google's index will drop out as 404s. | Decision D1, default: leave removed |
| Other `*.vercel.app` hosts | Per-deployment and branch URLs. Vercel adds `X-Robots-Tag: noindex` to preview and outdated production deployments ([Vercel KB](https://vercel.com/kb/guide/are-vercel-preview-deployment-indexed-by-search-engines)), but not to the current production deployment's own URL. Canonicals already point at `cinema.wadi.pk`. | SEO-03 adds a host-scoped noindex header |
| Change of Address tool | Not usable: it needs both sides as verified domain-level properties ([help](https://support.google.com/webmasters/answer/9370220)), and `vercel.app` can't be verified as a domain. | Not applicable |
| `CORS_ALLOWED_ORIGINS` | Browsers reach the API same-origin through the `/api` rewrite, so nothing needs to change. If it lists the old host, remove that entry. Docs disagree: plan L371 says "site origin only"; ADR-0011 L18 says it "stays empty". | Optional tidy-up |
| CSP | `default-src 'self'` covers any host. `img-src` lists only the Worker origin. No change needed. | Done |
| API rewrite, `API_ORIGIN` | Stay `https://moviespk-api.vercel.app` (OD12: never removed). | Unchanged |
| Images on `workers.dev` | See below. | Decision D6, default: keep |
| Search Console property | See below. | SEO-01 |
| Rename to "Cinema Ki Wadi" | See below. | Mostly done |

**Images on `workers.dev`.**
- For web search this hardly matters. Google ranks the page, and images on a separate CDN host are normal.
- Two small effects:
  - Google Images credits the image to the `workers.dev` host, though results still link to our page.
  - Visitors who inspect image URLs see `moviespk-img.moviespk.workers.dev`, which doesn't look like the brand. The About page prints this base URL (`app/about/page.tsx:111`).
- Moving images to something like `img.cinema.wadi.pk` would mean a Worker custom domain on the `wadi.pk` zone. OD2 and OD10 forbid that. It would also change every image URL (cold caches) plus the CSP, `NEXT_PUBLIC_IMAGE_BASE` and the healthcheck.
- **Recommendation:** keep `workers.dev`. The SEO gain doesn't justify reopening OD10.

**Subdomain authority.**
- Google says it has no preference between subdomains and subfolders for indexing and ranking ([crawling FAQ](https://developers.google.com/search/help/crawling-index-faq)). Its ranking systems "generally treat subdomains as part of a root domain" for result diversity ([ranking systems guide](https://developers.google.com/search/docs/ranking/ranking-systems-guide)).
- In practice `cinema.wadi.pk` starts with no authority, because `wadi.pk` itself serves nothing: the apex and `www` did not answer on 2026-12-13. So there is no authority to share and no risk from other content.
- Risk: if `wadi.pk` later hosts unrelated or low-quality content, the site-name system may mix the two. Google supports a separate site name for a subdomain ([site names](https://developers.google.com/search/docs/appearance/site-names)), so SEO-15 gives `cinema.wadi.pk` its own `WebSite` markup.

**Search Console.**
- Use a **Domain property for `wadi.pk`**: one DNS TXT record in the Cloudflare zone, covering all subdomains and both protocols ([property types](https://support.google.com/webmasters/answer/34592)).
- Also add a **URL-prefix property for `https://cinema.wadi.pk/`**. Its reports are scoped to this site, and it verifies automatically once the Domain property exists.
- Bing can import both from Search Console.

**The `.pk` country-code domain.**
- A ccTLD is "a strong signal" that a site targets that country ([multi-regional sites](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites)). The country-targeting setting in Search Console no longer exists ([help](https://support.google.com/webmasters/answer/12474899)).
- `cinema.wadi.pk` inherits the `.pk` signal. That helps for Pakistan searches and is the only geo signal we need besides content: city names, PKT, local addresses.

**Rename work ("MoviesPK" to "Cinema Ki Wadi").**

| Place | State |
|---|---|
| Titles, metadata, footer, nav wordmark, `/about`, `/privacy`, `/status`, error pages | Done. All read `SITE_NAME` (`web/src/lib/site.ts:10`). No visible "MoviesPK" left in `web/src`. |
| TMDB notice | **Must change.** TMDB's terms require the notice "*[Your Application]* uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB." (`docs/infrastructure-and-legal-audit.md:168`). The site still shows TMDB's older wording, "This product uses the TMDB API but is not endorsed or certified by TMDB." (`components/SiteFooter.tsx:11-13`, shown in the footer and on `/about`). Change it to "Cinema Ki Wadi uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB." (SEO-27). `architecture.md` L1036 and L1215 now quote that form. |
| Scraper User-Agent `MoviesPKBot/1.0 (+https://github.com/discortx/moviesPK; …)` | Not an SEO factor. Cinema operators see it in their logs. Renaming it (ADR-0011 suggests `CinemaKiWadiBot`) is decision D4. Before switching, check whether any stored robots.txt names `MoviesPKBot`, because a rename would stop those rules from matching. |
| Infrastructure IDs (Vercel projects, Workers, R2 buckets, Atlas DBs, `moviespk_scraper` package, `MOVIESPK_E2E`, localStorage key `moviespk.location.v1`) | Keep (OD13). Search engines never see them. Renaming would mean copying data, new credentials and redeploys with no SEO effect. The localStorage key in particular must not change without a migration, or returning visitors lose their saved city. |
| `project_statement.md` | Still titled "MoviesPK" and says "CineNear" (L4, L7, L84). It is the original brief, so leave it as is. |

---

## 4. Keyword and page map

No search volumes are given: we have no tool that measures them for Pakistan at $0. Search Console will show real queries once the site gets impressions (§10).

| Target searches (examples) | Page that should rank | URL | Notes |
|---|---|---|---|
| movies in Lahore today; Lahore cinema timings; cinema showtimes Karachi; Islamabad cinema timings; what's on at cinemas in Rawalpindi | City page | `/{city}` | Our strongest page type: unique, fresh, server-rendered. "Timings" is the common Pakistani English word: use it in the title (SEO-13). |
| cinemas in Lahore; Lahore cinema list | City page, cinemas section | `/{city}#cinemas` (same URL) | No separate page. |
| Cinepax Packages Mall showtimes; Universal Cinemas Emporium Mall timings; CineStar Township; Nueplex DHA timings | Cinema page | `/cinemas/{id}` | The chains' own pages will usually rank first. We can rank for "timings today" variants. |
| <film> showtimes Lahore; <film> cinema Pakistan; <film> timings Karachi | Movie page | `/movies/{slug}` | Needs SEO-05 first. City-specific variants are served by the movie page plus the city page. No `/movies/{slug}/{city}` pages for now (§5 content). |
| movies in cinemas in Pakistan now; new movies in Pakistani cinemas | Home | `/` | |
| Cinema Ki Wadi; cinema wadi pk; cinemakiwadi | Home | `/` | The name clashes with "Wadi Cinema" (Riyadh) in results (§9 R11). Fix with `WebSite.name` and `alternateName`. |
| cinema near me; nearest cinema | — | `/near-me` is noindex | Google answers "near me" searches from Maps and Business Profiles. We can't get one (§5 local). Keep noindex. |
| Roman Urdu: "aaj cinema mein konsi film lagi hai", "lahore cinema film timing", "cinema ki timing" | Home / city pages | — | **Now:** only the English-mixed ones ("cinema timing", "film timing") through natural English titles. **Later**, with the Urdu i18n work (not scheduled, `architecture.md` §15): Urdu-script pages with `hreflang`. **Not worth it:** full Roman Urdu sentences in English pages; that drifts toward keyword stuffing. |

---

## 5. Workstreams

Effort uses the plan's conventions: working days (d), "Must / Should / Could", and tasks over 2 d split (`plan.md` L1107). IDs are new and plan-local. §7 says how to fold them into the plan.

### 5.1 Domain, accounts and hosts

**SEO-01: Search Console** (done 2026-12-14)
- **What and why:** the only free source of query, indexing and Core Web Vitals data. Needed to measure everything else.
- **How:**
  1. Add a URL-prefix property `https://cinema.wadi.pk/`.
  2. Verify it. *(Done with the HTML file `web/public/google9e115c007e38cb42.html` (#359), not a `wadi.pk` Domain property: the owner chose to leave `wadi.pk`'s DNS alone. Keep the file: Google re-checks it.)*
  3. Submit `https://cinema.wadi.pk/sitemap.xml`.
  4. Inspect `/`, `/lahore` and one cinema page, and request indexing. *(Done for `/`, `/lahore`, `/karachi`, `/islamabad`.)*
- **Priority:** Must · **Effort:** 0.25 d (owner) · **Depends on:** nothing
- **Verify:** sitemap status "Success"; URL Inspection shows "URL is on Google" for `/` within about 2 weeks.

**SEO-02: Bing Webmaster Tools** (done 2026-12-14, imported from Search Console)
- **What and why:** Bing also feeds DuckDuckGo and others. Free.
- **How:** Bing Webmaster → Import from Google Search Console ([guide](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b)). Confirm the sitemap is listed.
- **Priority:** Must · **Effort:** 0.1 d (owner) · **Depends on:** SEO-01
- **Verify:** site verified; sitemap "Success".
- **Not done:** IndexNow. Next.js has no built-in support, Google doesn't use it, and the sitemap is enough at 60 URLs. Revisit if Bing indexing lags.

**SEO-03: noindex on non-canonical hosts**
- **What and why:** the current production deployment's own `*.vercel.app` URL can be crawled if a link to it leaks. A redirect would break the runbook's "does the deployment URL work?" check (`docs/runbook.md:349`), so use a header instead.
- **How:** in `web/next.config.ts` `headers()`, add `X-Robots-Tag: noindex` for `/:path*` with `missing: [{ type: "host", value: "cinema.wadi.pk" }]`, only when `VERCEL_ENV === "production"`. Test in `web/test/headers.test.ts`.
- **Priority:** Should · **Effort:** 0.5 d · **Depends on:** nothing
- **Verify:**
  - `curl -I` on the deployment URL shows the header;
  - `curl -I https://cinema.wadi.pk/` doesn't.

**SEO-04: Docs for the domain and name** (done on this branch, 2026-12-13)
- **What and why:** stale "no custom domain" and "MoviesPK" statements (list in §7) confuse later work.
- **How:** edited `plan.md`, `architecture.md`, ADR-0011, `docs/runbook.md` and `docs/infrastructure.md`; added a `plan.md` revision-history row.
- **Priority:** Should · **Effort:** 0.5 d · **Depends on:** owner decisions D1 and D2 (both answered)
- **Verify:** `git grep -n "MoviesPK uses TMDB"` returns nothing.

**SEO-27: TMDB notice wording**
- **What and why:** the footer and `/about` show TMDB's older notice. The current terms want the application named (§3, rename table). This is a compliance fix more than SEO, and the cheapest task in the plan.
- **How:** change `TMDB_NOTICE` in `web/src/components/SiteFooter.tsx` to "Cinema Ki Wadi uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.", built from `SITE_NAME`. Update `web/test/info-pages.test.tsx:45`, `web/e2e/foundation.spec.ts:33`, `web/e2e/nav.spec.ts:103` and `README.md:11`.
- **Priority:** Must · **Effort:** 0.25 d · **Depends on:** nothing
- **Verify:** unit and e2e tests; the live footer shows the new text.

### 5.2 Technical SEO

**SEO-05: Server-render the movie page's showtimes** (done 2026-12-13; ISR now 300 s)
- **What and why:** `MovieShowtimes` fetches with `useQuery` from `/api/v1/...` in the browser (`components/MovieShowtimes.tsx:109-130`). `robots.txt` disallows `/api/`, so Googlebot's renderer can't load those requests. The served HTML has no showtimes and no cinema links. The city and cinema pages already avoid this: the server fetches the data and the client takes over (`CityView.tsx:80`).
- **How:**
  1. In `app/movies/[slug]/page.tsx`, fetch today's showtimes for the movie on the server, falling back to tomorrow as the cinema page does.
  2. Pass them to `MovieShowtimes` as `initialData` for its default query (all cities, today).
  3. Make the Suspense fallback the rendered list, not the skeleton.
  4. Add a server-rendered line "Showing today at N cinemas in Lahore, Karachi, …", linking each city.
  5. Keep the movie page's ISR at 3600 s, or lower it to 300 s like the city pages so times don't go an hour stale. That costs more ISR writes; check against `docs/capacity.md`.
- **Priority:** Must · **Effort:** 2 d · **Depends on:** nothing
- **Verify:**
  - `curl` on a showing movie's page contains `/cinemas/` links and times;
  - Search Console URL Inspection → "View crawled page" shows them;
  - e2e test asserts the links exist with JavaScript disabled.

**SEO-06: Tell "showing" from "not showing" in the API**
- **What and why:** `nowShowing` is only ever set to true (`scraper/.../pipeline/upsert.py:215`), and the movie endpoint doesn't say when the movie last had a show. The web can't mark a past movie.
- **How:**
  1. Expose `lastShowingAt`, which maintenance already uses, or a derived `showing: boolean` from `GET /api/v1/movies/:slug`.
  2. Update the shared JSON schema, zod and pydantic contracts.
  3. Drop or fix `nowShowing`.
- **Priority:** Must · **Effort:** 1 d · **Depends on:** nothing
- **Verify:** contract tests; a movie with no future showtimes returns `showing: false` and its last date.

**SEO-07: Pages of movies no longer showing**
- **What and why:** without this, every film ever scraped stays an indexable page. After 90 days it has no poster or synopsis: thin pages that grow every month and can drag down how Google judges the site (Google's helpful-content and spam guidance; see §9 R1).
- **How:**
  - Movie page states:
    - **(a) Showing:** as now.
    - **(b) Not showing, last show within 30 days:** 200, a visible "Not in cinemas now. Last shown in Pakistan on {date}." with links to the city pages, still indexable. People search a film shortly after it leaves.
    - **(c) Not showing for over 30 days, or purged:** 200 with `robots: noindex, follow`. The page stays for bookmarks and old links.
  - No redirects: a film has no natural replacement, and redirecting to the city page would be a soft 404.
  - The sitemap already lists only showing films.
  - Files: `app/movies/[slug]/page.tsx`, `app/movies/[slug]/not-found.tsx` (its H1 "This movie isn't showing anymore" is used for unknown slugs; reword it to "We don't know this movie").
- **Priority:** Must · **Effort:** 1 d · **Depends on:** SEO-06
- **Verify:** unit tests for the three states; after a month, Search Console "Excluded by 'noindex' tag" lists only old films.

**SEO-08: Accurate `lastmod` in the sitemap**
- **What and why:** Google uses `lastmod` "if it's consistently and verifiably accurate" and ignores `changefreq` and `priority` ([build-sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)). We have real times.
- **How:** in `web/src/lib/sitemap.ts` (`app/sitemap.ts` until 2026-12-31); `sitemapXml` there writes the XML, so it must write `<lastmod>` too:
  - city: the newest `lastScrapedAt` among its cinemas, or `meta.dataAsOf` from the movies call it already makes;
  - cinema: `lastScrapedAt`;
  - movie: leave it out unless the API exposes when its showtimes last changed (don't invent it);
  - add `/about`;
  - keep `changefreq` and `priority` (harmless).
- **Priority:** Should · **Effort:** 0.5 d · **Depends on:** nothing
- **Verify:** `web/test/seo.test.tsx` sitemap case; live `sitemap.xml` shows `lastmod` changing after a scrape.

**SEO-09: Breadcrumbs and the missing internal links**
- **What and why:** the cinema page doesn't link to its city ("Cinema in {city}" is plain text). The movie page doesn't link to cities in its HTML. Breadcrumbs give both, and Google can show them in results ([breadcrumb](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb)).
- **How:**
  - Add a visible breadcrumb on cinema pages ("Home › Lahore › Cinepax Packages Mall") and on movie pages ("Home › Movies › {title}").
  - There is no movies index page. Use "Home › {title}", or the city when the page was reached with `?city=`. The breadcrumb must match the canonical URL, so use the city-less form.
  - Add a `BreadcrumbList` JSON-LD builder in `lib/seo.ts`.
  - Add "Other cinemas in {city}" links on the cinema page.
- **Priority:** Should · **Effort:** 1 d · **Depends on:** nothing
- **Verify:** Rich Results Test passes for breadcrumbs; the Search Console "Breadcrumbs" report shows valid items.

**SEO-10: 404 for unknown movies renders without the site layout**
- **What and why:** `/movies/no-such-film` returns 404 (correct), but the HTML is Next's bare error shell `<html id="__next_error__">` with no `lang` and no navigation. Users get a dead end, and crawlers find no links.
- **How:** find why `notFound()` from the movie route falls back to the error shell (likely thrown after streaming starts), and make it render `app/movies/[slug]/not-found.tsx` inside the layout.
- **Priority:** Could · **Effort:** 0.5 d · **Depends on:** nothing
- **Verify:** `curl` shows the 404 status with the nav, the footer and `lang="en"`.

**Already right, so no task:**
- Unknown city or cinema → 404.
- Trailing slash → 308 to the no-slash URL.
- `/near-me` and `/search` noindex.
- `?date=`, `?genre=`, `?sort=` and `?city=` are client-side state on the same HTML with a path-only canonical. Google's faceted-navigation advice is satisfied: no crawlable filter combinations.
- The city grid's "Show more" hides cards, but every movie showing today is in the sitemap and in the movie links on the page (22 on `/lahore`).
- Mobile layout is the primary design.

### 5.3 Performance and Core Web Vitals

**Baseline (production, mobile Lighthouse, lab data):**
- 2026-12-12: LCP about 3.4 s on `/` and `/lahore` (`docs/performance.md:388-456`); after #325, 3.3 s simulated and 3.1 s devtools-throttled.
- CLS 0 locally. No INP or field data: CrUX needs more traffic than the site has.
- Google's "good" thresholds: LCP ≤ 2.5 s, INP < 200 ms, CLS < 0.1 ([Core Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals)).
- Page experience is one signal among many. Google still ranks the most relevant page even when its experience is poor ([page experience](https://developers.google.com/search/docs/appearance/page-experience)).

So speed is worth finishing, but it isn't what holds rankings back now. The LCP fix is already audit item F-007; its next step is hydrating less of the city page. This plan doesn't duplicate it.

**SEO-11: Lighthouse CI on every page type**
- **What and why:** CI guards only `/`. A regression on movie or cinema pages goes unseen.
- **How:** add `/lahore`, one movie and one cinema URL from the mock API to `web/lighthouserc.json`, with the same assertions.
- **Priority:** Should · **Effort:** 0.5 d · **Depends on:** SEO-05, so the movie page measures its final shape
- **Verify:** `ci-web` passes with four URLs and fails on a deliberate regression.

**SEO-12: Record the post-#325 production numbers**
- **What and why:** the baseline after #325 exists only in F-007 notes.
- **How:** add an entry to `docs/performance.md`.
- **Priority:** Could · **Effort:** 0.25 d · **Depends on:** nothing
- **Verify:** the entry exists with dates and both throttling modes.

### 5.4 On-page

**SEO-13: Title and description templates**
- **What and why:** titles carry the most weight among on-page signals. The current ones miss "today" and "timings", and the movie description repeats TMDB text found on every film site.
- **How:** in each page's `generateMetadata`, using data the page already loads. The template adds " · Cinema Ki Wadi".

| Page | Title | Example | Description |
|---|---|---|---|
| Home | `Cinema showtimes in Pakistan today` (absolute: `Cinema Ki Wadi · Cinema showtimes in Pakistan today`) | Cinema Ki Wadi · Cinema showtimes in Pakistan today | `What's on today at {n} cinemas in Lahore, Karachi, Islamabad and {m} more cities. Times in PKT, updated through the day.` |
| City | `{City} cinema timings today: {n} movies` | Lahore cinema timings today: 18 movies · Cinema Ki Wadi | `Showtimes today at {k} cinemas in {City}: {Cinema A}, {Cinema B} and more. Times in PKT.` |
| Movie (showing) | `{Title} ({year}) showtimes in {City or "Pakistan"}` | Hexed (2026) showtimes in Pakistan · Cinema Ki Wadi | `Where to watch {Title} in cinemas: {k} cinemas in {cities}. Today's times in PKT.` |
| Movie (not showing) | `{Title} ({year})` | | `{Title} is not in cinemas in Pakistan now. Last shown {date}.` |
| Cinema | `{Name} timings today` (add `, {City}` when the name lacks it) | Cinepax Packages Mall, Lahore timings today · Cinema Ki Wadi | `Today's showtimes at {Name}, {street}, {City}: {n} movies. Times in PKT.` |

- Numbers come from the same data that renders the page: ISR keeps them as fresh as the page.
- Keep titles under about 60 characters where possible.
- No keyword lists, and each phrase once.
- **Priority:** Must · **Effort:** 1 d · **Depends on:** SEO-05 for the movie counts
- **Verify:**
  - `web/test/seo.test.tsx` cases for each template;
  - live HTML check;
  - after about 4 weeks, Search Console CTR per page type in `docs/seo-tracking.md`.

**SEO-14: Put the H1 first on home and city pages**
- **What and why:** the hero's slide titles are `<h2>`s that come before the page's `<h1>`. That doesn't break ranking, but it muddles the outline for crawlers and screen readers.
- **How:** either render the hero titles as `<p>` (they are promos, not sections) or move `LocationBar` before the hero in the DOM. Files: `components/Hero.tsx:247`, `components/CityView.tsx`. The hero is the LCP element: change no image or layout timing.
- **Priority:** Could · **Effort:** 0.25 d · **Depends on:** nothing
- **Verify:** the first heading in the HTML is the `<h1>`; Lighthouse accessibility "heading order" passes.

**Image alt text and slugs: no task.**
- Poster alts carry the title, and decorative backdrops are `alt=""`.
- Movie slugs are `title-year`, ASCII, and never change after insert (`upsert.py:61-72, 196-219`).
- Cinema IDs are hand-picked and stable. Cinepax IDs have no city (`cinepax-packages-mall`). Don't rename them: stable URLs matter more than a city word, which the title adds anyway.
- One weak spot: a movie title with no Latin letters gets `movie-<hash>`. That's rare. Leave it, and note it in R7.

### 5.5 Structured data

Each type, checked against Google's current documentation:

| Type | Rich result? | Our use |
|---|---|---|
| `Movie` | **Movie carousel**, mobile only. Needs `name` and an `image`, used with `ItemList` on a list page ([movie](https://developers.google.com/search/docs/appearance/structured-data/movie)). No region is stated; eligibility in Pakistan is **unverified**. | On movie pages (have); add `ItemList` on city pages (SEO-16) |
| `ItemList` (carousel) | Only combined with Movie, Recipe, Course or Restaurant ([carousel](https://developers.google.com/search/docs/appearance/structured-data/carousel)) | SEO-16 |
| `MovieTheater`, `ScreeningEvent` | **None.** Event rich results are limited to AU, BR, CA, DE, IN, Latin America, ES, UK and the US. Pakistan isn't listed, and the Event doc never mentions screenings ([event](https://developers.google.com/search/docs/appearance/structured-data/event)). | Keep for understanding only; tidy the address (SEO-16) |
| `WebSite` (site name) | **Site name** in results; subdomains supported ([site names](https://developers.google.com/search/docs/appearance/site-names)) | SEO-15 |
| `WebSite` `SearchAction` | **None.** The sitelinks search box was retired on 21 Nov 2024 ([announcement](https://developers.google.com/search/blog/2024/10/sitelinks-search-box)) | Don't add |
| `Organization` | Logo and knowledge-panel hints | SEO-17, after the final logo |
| `BreadcrumbList` | **Breadcrumb** in results | SEO-09 |

**SEO-15: `WebSite` markup with the site name**
- **How:** add `websiteJsonLd()` in `lib/seo.ts`: `name: "Cinema Ki Wadi"`, `alternateName: ["Cinema Wadi", "cinema.wadi.pk"]`, `url: https://cinema.wadi.pk/`. Render it on the home page only, as Google asks.
- **Priority:** Must · **Effort:** 0.25 d · **Depends on:** nothing
- **Verify:** Rich Results Test sees `WebSite`; in a few weeks, results show "Cinema Ki Wadi" as the site name.

**SEO-16: `ItemList` on city pages, and fixes to the existing JSON-LD**
- **How:**
  1. City pages get an `ItemList` of the day's movies, each with `url` to `/movies/{slug}` and `position`. This is the "summary page" pattern for the Movie carousel. Give each movie page's `Movie` an `@id` and an `image`, which the carousel needs.
  2. Map `genre` slugs to readable labels (already in `features/movies/filters.ts`).
  3. Add `addressLocality` (the city) to `MovieTheater.address`.
  4. Leave `Offer` as is (url only). Don't invent prices.
- **Priority:** Should · **Effort:** 1 d · **Depends on:** nothing
- **Verify:** Rich Results Test on `/lahore` and a movie page; snapshot test updated.

**SEO-17: `Organization` markup**
- **How:** `name`, `url`; `logo` once the final logo exists (the brand mark is a placeholder); `sameAs` with any social profiles (D5). Home page only.
- **Priority:** Could · **Effort:** 0.25 d · **Depends on:** the logo decision, D5
- **Verify:** Rich Results Test.

### 5.6 Content and page strategy

**Rules:**
- Every indexable page must carry facts a visitor came for: times, places, counts and dates from our own data.
- Never copy cinema or studio text, and never add filler text to make pages look bigger. Google's spam policies name both "doorway abuse" (many pages that funnel users to one page) and "scaled content abuse" ([spam policies](https://developers.google.com/search/docs/essentials/spam-policies)).

| Page type | Unique content it can carry | Change |
|---|---|---|
| City | Today's movies with times at each cinema; number of cinemas and movies; updated time in PKT; tomorrow fallback | SEO-22: one factual intro line |
| Cinema | Address, map/directions link (`lib/maps.ts` `directionsUrl`), phone, official website link, today's programme, formats seen in its showtimes (IMAX, 3D), languages, other cinemas in the city | SEO-21 |
| Movie | Where and when it plays in Pakistan, by city and cinema; formats and languages; first and last date in our data; Urdu title. The TMDB synopsis stays as supporting text, not the page's main content. | SEO-05, SEO-07 |
| Home | All cities at a glance | none |

**Date pages ("today", "tomorrow", "this weekend").**
- Don't create indexed date URLs.
  - `/lahore/tomorrow` would repeat `/lahore` with one day shifted.
  - Dated URLs (`/lahore/2026-12-14`) create an endless supply of pages that expire in a day: the low-value programmatic pattern Google warns about.
- Keep `?date=` as client state with the path canonical, as now. The city page already falls back to tomorrow late at night.
- "This weekend" could be a section on the city page later, not a URL.

**"Coming soon".**
- We only know films that already have showtimes, up to 7 days ahead. A real "coming soon" page would need release dates from TMDB, which is outside the scraper's job.
- Skip it, and revisit only if Search Console shows demand for "upcoming movies <city>".
- **Changed 2027-01-01 (owner):** built as `/coming-soon` (design.md M34). Four chains publish dated lists themselves, so no date comes from TMDB. The page and each announced movie are in the sitemap; the movie page's title is "… Release Date in Pakistan" until showtimes exist. One page for the whole country, not one per city.

**Movie × city pages** (`/movies/{slug}/{city}`).
- Not now. With 24 films and 11 cities that's up to 264 pages, most with one or two cinemas. That is close to doorway territory, and thin.
- Revisit after six months if Search Console shows the movie page getting impressions for "<film> <city>" searches it can't satisfy.

**SEO-21: Cinema page facts block**
- **What and why:** the cinema page is the best match for cinema-name searches but carries little besides times.
- **How:** in `app/cinemas/[id]/page.tsx`:
  - address with city;
  - "Directions" link (`directionsUrl`);
  - phone (tel: link);
  - "Official website" link (exists in data as `websiteUrl`);
  - formats and languages derived from the programme;
  - "Other cinemas in {city}" links.
  - Only data we already store. No facility claims (parking, food) that we can't source without copying cinema text.
- **Priority:** Should · **Effort:** 1 d · **Depends on:** SEO-09 (shares the city link)
- **Verify:** e2e test sees the block; the HTML contains the links.

**SEO-22: City page intro line**
- **How:** server-render one sentence above the grid: "{n} movies at {k} cinemas in Lahore today. Showtimes updated {time} PKT." It shares data with `LocationBar` and replaces nothing else.
- **Priority:** Should · **Effort:** 0.5 d · **Depends on:** nothing
- **Verify:** HTML check; the numbers match the grid.

**The purge job and indexed URLs.**
- The TMDB 6-month rule purges poster and synopsis 90 days after a film's last show (`plan.md` L927-934). The URL stays and the API still answers 200.
- With SEO-07 such pages are noindex well before the purge (30 days), so the purge never strips an indexed page.
- Cinemas that are disabled already return 404, which is right: Google drops them.

### 5.7 Freshness signals

The site really does change hourly, so show it honestly:
- **Visible:** "Showtimes updated {time} PKT" already exists on city, home and cinema pages. SEO-05 adds it to movie pages.
- **Sitemap `lastmod`** from real scrape times (SEO-08). Never set it to "now" on every build.
- **ISR:** 300 s on city and cinema pages already. A page is at most about 20 minutes behind a scrape (`plan.md` L988).
- **Don't fake it:** no `dateModified` in JSON-LD bumped on every render, and no "updated" text when the data didn't change.
- **When scraping stops,** the stale note appears after 6 h (`StaleNote.tsx`), and the F-004 healthcheck alarms after 6 h. Being honest when stale is also the right signal to users.

### 5.8 Local and Pakistan-specific

- **Region:** `.pk` ccTLD (strong signal), city names, Pakistani addresses, PKT shown, `og:locale en_PK`. Nothing else needed. Google ignores geo meta tags.
- **`<html lang>`:** keep `en`. `en-PK` is valid but adds nothing measurable.
- **Wording:** use Pakistani English: "timings", "cinema" (not "movie theater"), "PKT". Roman Urdu only where it occurs naturally (film titles). No Roman Urdu keyword phrases.
- **Urdu (later):** the Urdu i18n work in `architecture.md` §15 (`next-intl`, RTL) is the time to target Urdu-script searches, with `hreflang` `en` / `ur` / `x-default` ([localized versions](https://developers.google.com/search/docs/specialty/international/localized-versions)). It has no phase yet. Urdu movie titles already appear on pages and in `Movie.alternateName`, which helps a little now.
- **Google Business Profile:** not eligible. It needs in-person contact with customers at a location; online-only businesses are excluded ([eligibility](https://support.google.com/business/answer/13763036)). "Near me" and Maps results will stay the cinemas' own listings.

### 5.9 Off-page (links and mentions, $0)

| Activity | Safe? | Note |
|---|---|---|
| Link from the GitHub repo: "Website" field and README (SEO-23) | Safe | 5 minutes. The repo is public (Z6). |
| Link from `wadi.pk` if the owner ever puts a page there | Safe | Owner's choice |
| Posts in Reddit r/pakistan, r/lahore, r/karachi, r/islamabad and Facebook city and film groups: "I made a free site that lists today's showtimes" | Safe if each community's rules allow it, the post is honest about being the maker, and it's posted once, not spammed | After the GO decision (SEO-24) |
| Pakistani tech and film blogs (for example ProPakistani, TechJuice, Images/Dawn culture desk): a short note offering the free, non-commercial tool | Safe | They may ignore it. No payment, no "guest post for link" deals. |
| University film societies and computing societies | Safe | Personal contacts |
| Product Hunt / Hacker News "Show HN" | Safe | Little local value, but some links. Optional. |
| Asking cinemas to link to us | **Wait** (D8) | Draws the chains' attention to scraping. OD8 kept a low profile and a removal route. Revisit after launch. |
| Wikipedia links | **Avoid** | Conflict of interest; removed anyway |
| Link exchanges, directories that charge, PBNs, comment spam, paid posts | **Never** | Spam policy and $0 rule |

**SEO-23: Repo and profile links**
- **How:** set the GitHub repo's Website to `https://cinema.wadi.pk`; add the link at the top of `README.md`.
- **Priority:** Should · **Effort:** 0.1 d · **Depends on:** nothing
- **Verify:** link visible.

**SEO-24: Launch posts**
- **What and why:** the site is "not announced" (`docs/launch.md:4-5`). Some first links and visits help discovery.
- **How:** after GO, post once each in 4-6 communities (table above). Log each in `docs/seo-tracking.md`.
- **Priority:** Should · **Effort:** 1 d over two weeks (owner) · **Depends on:** GO decision, SEO-05, SEO-13
- **Verify:** Search Console "Links" shows external links within about 4-8 weeks (**assumption**: Google gives no timing).

### 5.10 Brand

- **One name everywhere:** "Cinema Ki Wadi" in `SITE_NAME`, `WebSite.name`, `og:site_name` on every page, social profile names, and the repo description. `cinema.wadi.pk` everywhere a URL is shown.
- **The name clash:** "Wadi Cinema" (Riyadh) and "Cineco Wadi Al Sail" show up for "cinema wadi". `alternateName` and consistent use are the remedy. Nothing else is in our control.
- **Favicon:** the current `favicon.ico` has a 48 px image, which meets Google's minimum (a multiple of 48 px). Once the logo is final, add `app/icon.png` (192 px) and `app/apple-icon.png` (180 px) (SEO-20).
- **Social profiles:** decision D5. Default: none until the owner wants to keep one up to date. An abandoned profile looks worse than none.

**SEO-20: Icons**
- **Priority:** Could · **Effort:** 0.25 d · **Depends on:** the logo decision
- **Verify:** the icons are served and listed in the page `<head>`.

### 5.11 Social previews

**SEO-18: Open Graph on every page**
- **What and why:**
  - `og:site_name` and `og:locale` disappear on pages that set their own `openGraph` (Next merges metadata shallowly; confirmed in live HTML).
  - City, cinema and home pages have no image, so shares on WhatsApp, which matters most in Pakistan, show no picture.
- **How:**
  1. Add a `pageOpenGraph()` helper in `lib/seo.ts` that always includes `siteName` and `locale`.
  2. Add a static default image `web/public/og-default.png` (1200 × 630, wordmark on the dark background, swappable when the logo changes) for home, city and cinema pages, with `twitter: summary_large_image`.
  3. Movie pages keep the poster.
  4. No generated images per page: `opengraph-image` with `ImageResponse` would run a function per image and adds little.
  5. The CSP doesn't apply here, because crawlers fetch `og:image` directly. The image is served from our own host, so it doesn't count against the Worker's limit.
- **Priority:** Should · **Effort:** 1 d · **Depends on:** nothing
- **Verify:** Facebook Sharing Debugger and a WhatsApp test message show title, site name and image for each page type.

**SEO-19: Poster previews on WhatsApp**
- **What and why:** movie `og:image` is a 342 px WebP. **Assumption:** some apps (older WhatsApp clients) don't render WebP previews, or need at least 300 px. Test before changing anything.
- **How:** share 3 movie URLs on WhatsApp (Android and iOS), Facebook and X. If WebP fails, the fix is out of scope here: R2 stores only WebP, so a JPEG copy would need an image-pipeline change. Raise it as a follow-up.
- **Priority:** Could · **Effort:** 0.5 d · **Depends on:** SEO-18
- **Verify:** test results logged in `docs/seo-tracking.md`.

### 5.12 Measurement

**SEO-25: Tracking table and weekly routine**
- **What and why:** analytics is off by design (`plan.md` L338, L1020). Search Console is the measuring tool.
- **How:** create `docs/seo-tracking.md` in the style of `docs/capacity.md`: a **Rule:** line, then one row per observation.

| Date | Period | Metric | Target | Actual | Source | Observations | Follow-up (owner) |
|---|---|---|---|---|---|---|---|
| 2026-12-20 | week | Indexed pages | ≥ 12 (home + cities) | | GSC Pages | | |

- Weekly, about 20 minutes, added to `plan.md` §18.2:
  - **Performance:** filter Country = Pakistan; compare 7 days with the previous 7 for clicks, impressions, CTR and average position; top 20 queries; top pages by type.
  - **Pages:** indexed vs not indexed, with reasons. Watch "Crawled, currently not indexed" (a thin-content signal) and "Alternate page with proper canonical" (expected for `?` variants).
  - **Sitemaps:** status and discovered count.
  - **Enhancements:** Breadcrumbs, and Movie carousel if it appears.
  - **Core Web Vitals:** likely "not enough data" for months.
  - **Links:** monthly.
  - **Bing Webmaster:** monthly.
- Queries to track: the brand, plus one city query, one cinema query and one movie query per top city (Lahore, Karachi, Islamabad), as they appear in GSC.
- **Priority:** Must · **Effort:** 0.25 d, then about 0.1 d per week · **Depends on:** SEO-01
- **Verify:** weekly rows exist.

**SEO-26: Scraper User-Agent rename (optional)**
- **What and why:** not an SEO task. It is listed because the brief asked to rename the User-Agent.
- **How:**
  1. Check stored robots.txt evidence for any rule naming `MoviesPKBot`.
  2. Then set the GitHub variable `SCRAPER_USER_AGENT` to `CinemaKiWadiBot/1.0 (+https://cinema.wadi.pk/about; <contact email>)`.
  3. Update `OFFLINE_USER_AGENT` and the docs.
- **Priority:** Could · **Effort:** 0.5 d · **Depends on:** D4
- **Verify:** the next scrape run logs the new UA; robots decisions are unchanged.

**Effort totals.** Must about 6.1 d (SEO-01, 02, 05, 06, 07, 13, 15, 25, 27). All tasks about 15.75 d, of which SEO-04 (0.5 d) is already done. Owner dashboard work is included at its own small estimates.

---

## 6. Phased schedule

Only P4-06 (soft launch and watch week) is open, and the GO decision is pending (`docs/launch.md:172-175`). No code during the watch week. Dashboard work doesn't touch the deployed code, so it can start now.

| When | Work | Notes |
|---|---|---|
| **Week 0** (now, during the watch week) | SEO-01, SEO-02, SEO-23, the SEO-25 table. Owner decisions D1-D8. | Dashboard and docs only. Brand and home indexing starts. |
| **First month** (after GO) | SEO-27, SEO-05, SEO-06, SEO-07, SEO-13, SEO-15, SEO-18, SEO-03 | About 7 d of code. SEO-27 is a quarter-day fix and can go first. Do SEO-05 first, since others depend on it. Then SEO-24 launch posts. |
| **Months 2-3** | SEO-08, SEO-09, SEO-16, SEO-21, SEO-22, SEO-11, SEO-14, SEO-19, SEO-12 | About 5.5 d. Start these only once Search Console data exists, so it can show what matters. |
| **Ongoing** (P5 Operate) | Weekly SEO-25 check; F-007 hydration work; SEO-17 and SEO-20 when the logo is final; SEO-26 if decided | Fold into the §18.2 routine |

---

## 7. Changes to `plan.md` and `architecture.md`

**Made on this branch (2026-12-13, SEO-04):**
- `plan.md`:
  - status line and a revision-history row "2.2 (owner clarification)";
  - §1 name and hourly scrapes;
  - OD10 and OD12 (the `wadi.pk` zone is on the owner's personal Cloudflare account; old host removed);
  - D10, D14 and the CineNear proposal;
  - the Forbidden list (custom domain only for the API or images);
  - leftover "MoviesPK" in current text;
  - the JSON-LD escape typo (`\u003c`) in §9.3 and P3-10;
  - P4-06 host;
  - R23.
- `architecture.md`:
  - status note;
  - OD12 note;
  - OD2 references, cost row and resolved-questions list;
  - "MoviesPK" in current text, with the TMDB notice in the new form;
  - scrape cadence (hourly), canary schedule (every 4 h);
  - single dark theme;
  - R18.
- Also fixed: ADR-0011 (dated amendments), `docs/runbook.md` (test dispatch URL, `wadi.pk` fallback), `docs/infrastructure.md` (the personal Cloudflare zone).

**Still open, after the SEO plan is adopted:**
- `plan.md` L361: example UA `MoviesPKBot/1.0` (after D4).
- `plan.md` §9.3 SEO: add the WebSite and BreadcrumbList markup, the movie-page server rendering, the "not showing" states and `lastmod`.
- `plan.md` §18.2: add the weekly Search Console check.
- `plan.md` Appendix A: add the SEO tasks with new IDs (D9), with a revision-history row and the effort delta.
- `architecture.md` §8.2 (L749): add the SEO items.
- `architecture.md` effort figures (L1391, L1415, L1428: 85.5 d / P2 26.5 d / P3 17.5 d) differ from the plan's 86.5 / 27.0 / 18.0. Not SEO; noted for the next plan revision.

---

## 8. Owner decisions needed

| # | Decision | Recommended default |
|---|---|---|
| D1 | Add `moviespk-web.vercel.app` back with a 308 redirect, or leave it removed? | **Decided 2026-12-13: left removed.** The site was never announced, and canonicals always pointed elsewhere. Revisit only if Search Console shows links to the old host. |
| D2 | `wadi.pk` is a Cloudflare DNS zone, but OD12 said it wasn't. Which account? | **Answered 2026-12-13:** the owner's personal account, separate from the project's. Recorded in OD12. Keep `cinema` DNS-only (grey cloud). |
| D3 | Analytics: stay off, or add a privacy-friendly counter? | **Stay off.** Search Console covers search. A cookieless counter (for example Cloudflare Web Analytics) still adds a third-party script, a CSP change and a privacy-page change. Vercel Analytics is on the Forbidden list. |
| D4 | Rename the scraper User-Agent to `CinemaKiWadiBot`? | Yes, after checking stored robots rules (SEO-26). Low priority. |
| D5 | Create social profiles? | **No**, until someone will keep them current. Reserve the handle "cinemakiwadi" on X, Instagram and Facebook if available, to stop squatting. |
| D6 | Move images to a custom domain (would change OD2 and OD10)? | **No.** Negligible SEO effect, real cost and risk. |
| D7 | Policy for pages of films no longer showing (SEO-07)? | Indexable for 30 days after the last show with a "not in cinemas now" note, then `noindex, follow`. Never redirect. |
| D8 | Ask cinemas for links? | **Not now.** Revisit 3 months after launch. |
| D9 | Where the SEO tasks live in the plan | As new P5 tasks (P5 has no tasks yet), keeping the SEO-xx numbers in their titles for traceability |

---

## 9. Risks and what we deliberately won't do

| # | Risk | Checked or assumption | Mitigation |
|---|---|---|---|
| R1 | **Thin or programmatic pages:** old movie pages, or many near-identical pages | Checked: past movies stay indexable today (§2) | SEO-07; no date or movie×city pages (§5.6) |
| R2 | Movie pages look thin because showtimes are client-only | Checked (live HTML: 0 cinema links) | SEO-05 |
| R3 | Duplicate content from `?` variants | Checked: canonical to the path, same HTML | None needed; watch the GSC "Alternate page" count |
| R4 | `vercel.app` hosts indexed | Checked: old domain 404; deployment URLs rely on canonicals | SEO-03 |
| R5 | Google treats showtime pages as low value; no rich results in Pakistan | Checked: Event rich results exclude PK. Movie carousel region unverified. | Win on titles, freshness and links, not markup |
| R6 | Scraper downtime makes pages stale | Checked: stale note after 6 h, F-004 alarm after 6 h | Honest stale note; fix fast; never fake freshness |
| R7 | Slug quirks (`movie-<hash>` for non-Latin titles; Cinepax IDs without city) | Checked in code | Leave; titles carry the city |
| R8 | Subdomain authority starts at zero | Checked: `wadi.pk` and `www` did not answer on 2026-12-13. A sibling site, `mobile.wadi.pk` ("Mobile ki Wadi"), is live: real content, so no risk, and a link between the two is legitimate. | Links (§5.9); own `WebSite` markup |
| R9 | Removing the old domain might let someone else claim `moviespk-web.vercel.app` | **Assumption:** not verified whether Vercel frees the name | Canonicals point to us; a squatter can't affect our pages. Watch for misuse. |
| R10 | **Competitors.** Search results seen for our queries: news (Dawn, Tribune, Daily Times, Daily Ausaf), property-portal blogs (Graana, Zameen), the directory locatecinemas.com, Wikipedia, and foreign listing sites. No live Pakistani showtime aggregator showed up. Ticketing sites (BookMe, EasyTickets) and chain apps exist. The chains' own sites (Cinepax, Universal, CineStar, Nueplex) weren't opened, by rule. | **Partly checked.** The search tool was US-based and not Google, so positions on google.com.pk are **unverified**. No volumes known. | Re-check real positions in Search Console after 2 months |
| R11 | Name clash with "Wadi Cinema" (Riyadh) and others | Checked (search results) | `WebSite.alternateName`, consistent naming, links |
| R12 | The movie page's ISR is 3600 s, so times can be up to an hour behind | Checked (`revalidate = 3600`) | SEO-05 considers 300 s |

**Not doing, on purpose:**
- keyword stuffing, hidden text, doorway or city×movie pages, dated URL pages;
- fake reviews or ratings (the site shows no ratings);
- buying links or exchanging them;
- paid SEO tools;
- scraping more sources or copying cinema text or artwork to "add content";
- `SearchAction` markup (retired);
- IndexNow (for now);
- a Business Profile (ineligible);
- tracking scripts;
- sending user location anywhere.

---

## 10. Measurement plan and checkpoints

What Search Console can tell us without analytics:
- which queries show our pages, and how often (impressions);
- clicks, CTR and average position;
- which pages are indexed, and why others aren't;
- the links Google knows about;
- rich-result validity.

It can't tell us what visitors do on the site. That is the accepted cost of D3.

| Checkpoint | What to expect (no guarantees) | Act if not |
|---|---|---|
| **2 weeks** after SEO-01 | Sitemap read. Home and most city pages indexed. Brand search "Cinema Ki Wadi" shows the site. A few impressions. | URL Inspection on missing pages; check robots and canonical |
| **2 months** | Most city and cinema pages and current movie pages indexed. Impressions for "<city> cinema timings" and cinema-name searches, mostly beyond page 1. First external links after SEO-24. Site name shown correctly. | Review titles (SEO-13) against the top GSC queries. Check "Crawled, not indexed" for thin pages. |
| **6 months** | Steady clicks from long-tail city and cinema timing searches. Some first-page positions for less contested phrasings. The chain sites still ahead for their own names. Movie carousel only if Google shows it in Pakistan. | Revisit movie×city pages and the "coming soon" idea only if the data shows demand |

All of this should be recorded in `docs/seo-tracking.md` (SEO-25) and summarised monthly with the §18.2 check.

---

## Open questions for the owner

1. Will you add the Search Console TXT record in your personal Cloudflare zone for `wadi.pk` (SEO-01)?
2. Do you want social profiles, or just reserved handles (D5)?
3. Is 30 days the right window before an old film's page goes noindex (D7)?
4. Will you post the launch messages yourself, and in which communities (SEO-24)?
5. Is the final logo coming soon? It gates SEO-17, SEO-20 and the default OG image's final look.
6. Should the SEO tasks become P5 tasks in `plan.md` (D9), and should SEO-05 wait for GO or go in now as a fix?

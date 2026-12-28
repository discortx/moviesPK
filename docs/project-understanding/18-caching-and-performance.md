# 18 · Why an update can take time to appear

A cache is a copy that can be reused. A hit supplies that copy. A miss sends work to the next layer. A fresh copy can still describe an old show. A scraper may have just corrected MongoDB while a visitor reads an earlier page. MongoDB holds the application's records and R2 holds image files. Those stored records survive a browser reload and have their own cleanup rules. The reusable copies below have separate lifetimes.

## Work from the screen backwards

| Layer and source | What identifies a copy | Reuse, expiry and replacement |
|---|---|---|
| [TanStack Query](../../web/src/components/Providers.tsx) in one mounted provider | Arrays such as `["city-movies", city, date]`, `["movie-showtimes", slug, city, date]`, `["cinema-showtimes", id, date]`, `["days", slug, city]`, `["search", term, city]` | Same keys can share data and in-flight requests. Fresh for 300,000 ms. On a miss use the browser API. One retry, focus refetch disabled. Stale data becomes eligible for another fetch, without a periodic refresh guarantee. No custom garbage-collection time or disk persistence here |
| Browser HTTP cache | Method and URL subject to varying headers such as Origin | Cacheable API JSON advertises 60 seconds, sometimes less. A fresh copy saves a network call. Later the client may validate or request a new body. Health and API errors say no-store |
| [Server data fetch](../../web/src/lib/api.ts) | URL including API origin, query, date and relevant fetch settings | `next.revalidate` commonly 300 seconds for listings, showtimes, days, details and status, 3,600 for cinema lists in CityView and directory, about and sitemap inputs. Cinema detail uses 300 for the list. Missing data needs the API again. These options do not force the edge to discard its own copy |
| Rendered route and static assets | Language and page path, including a city, film or cinema identifier. Client-only filters reuse the underlying page | Static pages can be prepared at build. Incremental static regeneration (ISR) allows cached output to be rebuilt after the interval as requests arrive. Home, cities, directories, status and both detail modules declare 300 seconds. About and sitemap declare 3,600. Locale and city parameters are enumerated. Detail IDs are resolved on demand. Exact platform cache state and build classifications were not measured |
| [Vercel edge instructions](../../api/src/middleware/cacheHeaders.ts) | API path and query, with `Vary: Origin`. Platform key normalization is outside this repository | Shared hits save execution and database work. Misses run Express. The table below describes emitted headers. No separate in-process route response map was found |
| [Image delivery](../../images-worker/wrangler.jsonc) | Worker host and versioned width-specific image path. Nonempty queries are rejected by the handler | Workers Caching enabled in both configurations, including across deployments. Reusable success for one year, immutable. A cache hit can save Worker and R2 work. A miss opens [handle](../../images-worker/src/index.ts). Missing objects can be cached for 60 seconds. 405 and storage exceptions (503) use no-store |
| [Footer art](../../web/next.config.ts) | `/wadi/` URL with generated version information | Public, immutable, 31,536,000 seconds. Changing the URL enables a new fetch. These special headers do not apply to every public file |

No scraper-to-Next invalidation call was found. The server's rendered page and its fetch cache can interact, and a platform may evict entries early. Adding all the durations together does not establish a maximum delay. Next link navigation can prepare content ahead of a click. [LocaleLink](../../web/src/components/LocaleLink.tsx) uses Next Link and the [router wrapper](../../web/src/features/locale/navigation.ts) preserves language for prefetch too. The application does not set a site-wide prefetch lifetime.

## What the API asks the edge to do

The values below are seconds from [POLICIES](../../api/src/policies.ts). A dash means that particular extension is omitted. While revalidating means an earlier answer can be served as a new one is fetched. On error means asking the cache to reuse an earlier success if upstream fails. These are requested policies. Actual support and behavior at individual locations were not verified.

| GET under `/api/v1` | Fresh | While revalidating | On error |
|---|---:|---:|---:|
| `health` | no-store | — | — |
| `cities`, `cinemas` | 3600 | 86400 | — |
| `cinemas/nearby`, `cinemas/:id`, `movies/:slug` | 3600 | — | — |
| `movies`, `days`, both `/showtimes` routes | 300 | 600 | 86400 |
| `search` | 600 | — | — |
| `status` | 300 | — | — |

`Vercel-CDN-Cache-Control` carries the edge policy. `x-vercel-enable-rewrite-caching: 1` requests caching through the website rewrite. The ordinary `Cache-Control` header targets browsers. [etag.ts](../../api/src/middleware/etag.ts) gives a successful JSON answer a short identifier calculated from data and dataAsOf. A changing generation time alone leaves it unchanged. Matching `If-None-Match` returns 304 without the body. This saves bytes. When Express computes that identifier the handler has already done its database work. [errorHandler](../../api/src/middleware/errorHandler.ts) strips the edge settings and tag on errors.

### Midnight example

At 23:58 PKT, approximately 120 seconds remain. For a movies request without `date`, the fresh edge allowance becomes 120 seconds, the extra revalidation window becomes zero and the browser allowance stays 60. With 20 seconds left the browser also drops to 20. This applies to the routes marked `today` including `days`. The code retains the on-error allowance. Explicit dates keep the full policy because tomorrow has a different URL.

[usePktToday](../../web/src/features/time/usePktToday.ts) checks immediately after hydration and every minute. HomeRows, CityMovies and CinemasDirectory adopt a client date exactly one day after the server date. A tab left open longer is not covered by that guard. [Search today](../../web/src/features/movies/useSearchableMovies.ts) uses `["movies", citySlug]` without a day. The browser query cache can therefore outlive an HTTP midnight cutoff. The calendar timer is distinct from refetching every list.

[StaleNote](../../web/src/components/StaleNote.tsx) compares the minute-rounded clock with scrape time, warning after six hours. Missing or invalid timestamps do not produce that note. Its subscription does not itself start an interval. On the landing page the newest timestamp represents the scope, so one recently refreshed venue can prevent a city-wide warning even when another venue is stale.

## Earlier work reused by the scraper

| Scope | Key, lifetime and effect |
|---|---|
| [HTTP client](../../scraper/src/moviespk_scraper/core/http.py) and [robots rules](../../scraper/src/moviespk_scraper/core/robots.py) | Host policy reused within a run. An uncached host needs the rules first. For eligible GETs, a URL entry stores validators and response. Repeated requests can send ETag or last-modified conditions. A 304 reuses the body, a fresh eligible 200 can update it. POST and requests carrying explicit cookies bypass this conditional path. It still costs a request |
| [Adapter context](../../scraper/src/moviespk_scraper/adapters/) | During a cinema run `ctx.extra` holds `chalo_shows`, `cinepax.movies`, `nueplex_shows`, `schedules_shows` or `vista.films`. A hit avoids re-fetching a common source to derive titles and shows. A new context starts empty |
| [Canary](../../scraper/src/moviespk_scraper/pipeline/canary.py) | Terms hashes by URL including a possible missing value. Shared URLs need a single lookup per check run. Stored evidence baselines serve a separate comparison purpose |
| [Matcher](../../scraper/src/moviespk_scraper/pipeline/match.py) | Alias lookup first. Per-run title-key lock and result cache avoid duplicate searches. TMDB search failures are excluded from that cache. Refresh results including failure are remembered per TMDB ID for the run. Stored aliases and movie fields survive between jobs. Refresh becomes due after seven days or when missing, when relevant films are processed |
| [TMDB client](../../scraper/src/moviespk_scraper/services/tmdb.py) and [image step](../../scraper/src/moviespk_scraper/services/images.py) | Configuration can accept a supplied copy younger than seven days. The image step calls without a persisted copy and remembers the image base. Movie details by TMDB ID and separate already-processed movie ID sets for posters and backdrops limit repeat work per run. A new run can try again. Existing art, refresh and rebuild flags affect eligibility |

A new image key changes the browser address. Removing an old file from R2 does not recall copies already held by browsers. [Retention rules](17-data-lifecycle-and-business-rules.md) apply separately to records and objects.

## Where the work goes on a miss

- [Database client](../../api/src/db.ts) shares a connection promise within a warm process. It permits up to five pooled connections with minimum zero, 60-second idle timeout and five-second server selection timeout. A failed connection clears the promise. A fresh serverless instance has to initialize and connect, a cold start. This reuses connections without caching query results.
- [Indexes](../../scripts/create_indexes.js) support title search, geographic lookup, cinema and movie time windows and latest runs. Indexes organize access to current records. Actual query plans and the database engine's memory use require separate observation.
- [Route limits](../../api/src/policies.ts) bound returned counts, including 200 movies, 200 cinema list entries, 300 shows per detail schedule and 10 results per search category. These are record limits, not byte ceilings or a guarantee that the underlying aggregation is small. Status asks for seven runs per enabled cinema. The grid paginates already delivered data. Clicking Show more does not fetch another API page.
- [Image helpers](../../web/src/lib/images.ts) offer poster widths 185, 342 and 780. Backdrops provide 780 and 1280 with 1920 when stored width warrants it, and a separate 640 phone source when flagged. The [home hero](../../web/src/components/Hero.tsx) prefers a portrait poster below 640 pixels when both are available. The first hero is eager, the next image can preload after five seconds, and off-screen posters normally load lazily. Next image optimization is disabled. The layout can preconnect to the configured art origin.
- [HeroProjector](../../web/src/components/HeroProjector.tsx) splits optional 3D work into a later dynamic import. Reduced motion, device limits or graphics errors can select a still picture. The [Lighthouse configuration](../../web/lighthouserc.json) checks the median run of three local homepage trials against 2,500 ms for largest contentful paint (when the main visible element appears) and 204,800 bytes of script transfer. [Earlier measurements](../performance.md) describe other builds and fixtures. They are not current bundle sizes or a promise about production speed.

**When a change seems invisible**, check the city, PKT date and active status first. Then distinguish the source scrape timestamp from API generation time, rendered page age and the browser's retained query. A full reload can replace a tab's query state while receiving the same cached page. Artwork needs a new reference to select a different immutable URL. See [request traces](08-api-request-lifecycle.md) and [troubleshooting](28-troubleshooting-guide.md).

# 08 · From a click to the screen

A request asks another component for information. A visitor may see a page without any new database query. The website, the browser and the API host can each reuse earlier work. A fresh request never starts a cinema scrape. The examples below assume a synthetic visit on 28 December 2026, Pakistan time. Paths in the walkthroughs are relative to `/api/v1/` unless they name a website page.

## The common path for all data reads

1. [The API client](../../web/src/lib/api.ts) adds the version prefix. Server pages use `serverGet(path, seconds)` and the configured `API_ORIGIN` directly. Next may reuse page HTML or the result of a previous fetch. Missing origin rejects with internal status 0. `serverGetOrNull` catches errors and gives the caller a fallback signal.
2. Browser components use `browserGet` through the [query provider](../../web/src/components/Providers.tsx). A fresh matching key supplies data immediately. Otherwise a GET goes to the website's own address. [Next rewrites](../../web/next.config.ts) forward the API path to the configured host. The browser can reuse an HTTP response too. If the rewrite is absent this relative URL cannot reach Express through that configuration.
3. A fresh shared copy at the API edge avoids Express and MongoDB entirely. On a miss, [app.ts](../../api/src/app.ts) logs the request, applies Helmet security headers, then CORS rules for browsers contacting the API directly. Allowed origins get sharing headers. OPTIONS ends with 204. All listed data routes use GET.
4. [policy](../../api/src/policies.ts) selects a strict query validator. Unexpected fields fail with 400 before database work. [params.ts](../../api/src/lib/params.ts) restricts city names to known slugs, accepts real PKT dates from yesterday through today plus 14 and defaults omitted dates to today. Yesterday accommodates requests crossing midnight and yields no upcoming screenings. Path IDs use lowercase alphanumeric groups with single hyphens and at most 80 characters. A bad path identifier returns 404.
5. Cacheable routes set headers and wrap JSON output to compute a response identifier. The handler obtains the shared database via [dbAccess.getDb](../../api/src/db.ts). The route-specific reads appear below. [Serializers](../../api/src/lib/serialize.ts) convert internal records to public fields. The response carries `data` and `meta.generatedAt`, sometimes `meta.dataAsOf`. A matching conditional request can get 304 and reuse the prior body.
6. The browser or server parses JSON, and components consume `data`. TypeScript describes expected fields without validating every payload at runtime. [Error handling](../../api/src/middleware/errorHandler.ts) removes cache headers and emits a non-cacheable error. Non-success HTTP results make `getJson` throw. Browser query defaults allow one retry. A failed optional section may vanish while the rest of the page works.

`generatedAt` measures answer creation. `dataAsOf` can measure the most recent successful source update among many cinemas. They answer different questions. See the [endpoint catalog](07-api-endpoint-reference.md) for precise shapes and the [cache table](18-caching-and-performance.md) for timers.

## 1. Open home or a city page

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Next
    participant E as API edge
    participant A as Express
    participant D as MongoDB
    B->>W: GET /lahore
    alt Reusable page
        W-->>B: Earlier page and React data
    else Render or regenerate
        loop Each needed fetch absent from Next data cache
            W->>E: GET versioned movies, cinemas or showtimes
            alt Fresh API copy
                E-->>W: Cached JSON
            else Origin needed
                E->>A: GET with city and allowed fields
                A->>D: Read matching records
                D-->>A: Documents and grouped rows
                A-->>E: Public data and metadata
                E-->>W: JSON
            end
        end
        W-->>B: Rendered page
    end
    B->>B: Hydrate controls and check local date
```

The movie and cinema requests can run together. Featured showtimes depend on the movie result. A page may also be served while a replacement is prepared.

1. [Home](../../web/src/app/%5Blocale%5D/page.tsx) passes a null city. [CityPage](../../web/src/app/%5Blocale%5D/%5Bcity%5D/page.tsx) checks its built-in list. [CityView](../../web/src/components/CityView.tsx) runs `movies?city=lahore&date=2026-12-28` and `cinemas?city=lahore` for Lahore. Home omits city in both.
2. [moviesRouter](../../api/src/routes/movies.ts) reads IDs of enabled cinemas. `showtimeWindow` starts at the later of now or PKT midnight and excludes the next midnight. MongoDB groups active shows by movie, taking distinct formats, languages, cinemas and earliest start. The handler finds up to 200 matching films alphabetically, merges languages and attaches sorted lists. [cinemasRouter](../../api/src/routes/cinemas.ts) returns up to 200 enabled cinemas by name and the latest valid scrape timestamp.
3. A successful empty movie result triggers a tomorrow lookup. Only a nonempty tomorrow replaces today. A failed request yields unavailable content rather than evidence that there are no shows. `featuredPicks` selects up to four films. Parallel `movies/<slug>/showtimes?city=lahore&date=2026-12-28` requests provide the next-show cards using the grouping in section 3. Failure of one leaves that card with less information.
4. `LocationBar` counts venues with shows and, nationally, their distinct cities. `HomeRows` renders the hero, topic rows and cinema tickets. The browser checks for the next PKT day and requests the new day's films if needed. Artwork uses a different host.

## 2. Choose a city, date or filter

```mermaid
sequenceDiagram
    participant P as Visitor
    participant V as MoviesBrowser
    participant Q as Query cache
    participant W as Next rewrite
    participant A as API
    P->>V: Lahore then tomorrow
    V->>V: Replace URL and keep scroll
    V->>Q: Look up city and date
    alt Fresh result
        Q-->>V: Movie list
    else Needs data
        Q->>W: GET /api/v1/movies?city=lahore&date=2026-12-29
        W->>A: Same path at API origin
        A-->>W: Cached or newly grouped data
        W-->>Q: JSON
        Q-->>V: New list or error
    end
    P->>V: Select horror
    V->>V: Filter current list and reset page size
```

Selecting another date changes the list identity. A genre choice only changes which existing records appear.

1. [SiteNav](../../web/src/components/SiteNav.tsx) saves a choice through `pickCity` or clears it with `forget`. On home this is a page navigation as above. [MoviesBrowser](../../web/src/components/MoviesBrowser.tsx) registers a different action through `useRegisterPageScope`. It replaces the current query with the new city, preserving other selections.
2. The national server list includes available dates from `days`. A specific city enables `days?city=lahore`. [daysRouter](../../api/src/routes/days.ts) resolves enabled cinemas and optionally one movie, then groups future active shows through the end of day 14 using the +05:00 calendar. Each date gets distinct movie and venue counts. Unknown scoped entities can yield an empty array.
3. [CityMovies](../../web/src/components/CityMovies.tsx) reads `date` through `validDate`. An exact match with server city and day uses the supplied list. Other choices use `["city-movies", citySlug, day]` and the same movie aggregation as home. Waiting, API failure, empty day and all films excluded by filters have distinct branches. A failed next-day refresh at rollover can keep the server list.
4. [CinemasDirectory](../../web/src/components/CinemasDirectory.tsx) applies the city to already loaded venues locally. A different date needs the national `movies?date=...` list to count films per venue. A failed count request offers retry. It does not imply the cinema has zero films.

## 3. Open a movie

1. [MoviePage](../../web/src/app/%5Blocale%5D/movies/%5Bslug%5D/page.tsx) and its metadata function call `loadMovie("blue-orbit")`. Bad slugs and API 404s lead to the movie-specific missing page. Other detail failures propagate to error handling.
2. `movies/blue-orbit` looks up the slug in `movies`. It collects distinct languages from upcoming active shows at enabled cinemas, even beyond today, and merges these into the detail record. A movie can exist without an upcoming screening.
3. `loadShowtimes` fetches the national dated schedule and `days?movie=blue-orbit` together. If today returns no cinemas it attempts tomorrow. The schedule handler reads the movie, enabled venues, then up to 300 matching active shows ordered by start and ID. It groups by cinema, excludes empty groups, and serializes cinema and show information.
4. [MovieShowtimes](../../web/src/components/MovieShowtimes.tsx) seeds only unscoped queries with matching server data. A selected city fetches `movies/blue-orbit/showtimes?city=lahore&date=2026-12-28` and `days?movie=blue-orbit&city=lahore`. With no explicit day an empty today can roll to tomorrow. With an explicit day the chosen date holds. It displays grouped times, loading, retry or a no-shows response. [MoreMovies](../../web/src/components/MoreMovies.tsx) uses the dated movie list for additional suggestions.

## 4. Open a cinema

1. [CinemaPage](../../web/src/app/%5Blocale%5D/cinemas/%5Bid%5D/page.tsx) validates the identifier. `loadCinema` fetches `cinemas` and finds the ID in that list. The separate single-cinema API exists but this page uses the list. A venue missing from that capped result leads to 404. A failed list read throws.
2. `cinemas/sample-hall/showtimes?date=2026-12-28` checks the cinema is enabled and reads at most 300 eligible screenings sorted by start and ID. It groups them by movie and joins movie documents sorted by title. `meta.dataAsOf` comes from this cinema. Empty today can trigger a tomorrow lookup.
3. [CinemaShowtimes](../../web/src/components/CinemaShowtimes.tsx) starts with the server day when appropriate. A date change uses `["cinema-showtimes", cinemaId, date]`. An absent seed allows a browser request. There is a retry control for failure and a distinct empty programme. The venue header remains useful for directions or calling.

## 5. Search

```mermaid
sequenceDiagram
    participant B as Search panel
    participant Q as Browser queries
    participant A as API via rewrite
    participant D as MongoDB
    B->>Q: Get today, tomorrow and cinemas in scope
    Q-->>B: Reuse or fetch lists
    B->>B: Normalize and match words locally
    opt No local movie after typing settles or full results requested
        B->>Q: Look up normalized term and city
        opt Cache miss through to server
            Q->>A: GET /api/v1/search?q=blue
            A->>D: Enabled venues, upcoming IDs, text and prefix matches
            D-->>A: Ranked candidates
            A-->>Q: Movies and cinemas
        end
        Q-->>B: Results or failure
    end
```

Typing can return a local title immediately. The full search spans later showings too.

1. Opening the panel enables [useSearchableMovies](../../web/src/features/movies/useSearchableMovies.ts) and a cinemas query. Today's request omits date. Tomorrow uses an explicit date. The hook keeps today's entry first when IDs repeat. With no searchable term, the nav offers up to five popular films.
2. [match.ts](../../web/src/features/search/match.ts) trims, folds whitespace, lowercases and truncates at 40. Search starts at two characters. Title and original-title word starts precede genre matches. The nav shows up to five movies and three cinemas. With no matching local movie, settled input after 300 milliseconds and lists no longer jointly pending, it enables an encoded `search?q=...`, scoped by city if present.
3. Enter or see-all opens [SearchPage](../../web/src/components/SearchPage.tsx). A searchable query enables the API lookup even with local matches. [searchRouter](../../api/src/routes/search.ts) validates 2–40 normalized characters. It reads enabled venues, distinct future active movie IDs, text-index matches by relevance and escaped title prefixes by name. Text matches come first, duplicate IDs drop out. It also searches enabled cinema name prefixes. The cap is ten of each.
4. Local results bridge waits and failed API calls. Urdu can retain translated local genre and city matches if the API returns no results. A browser-local match and a server text search can disagree. New queries move focus to the results heading.

## 6. Find nearby cinemas

[LocationProvider](../../web/src/features/location/LocationProvider.tsx) requests device coordinates only after a click. [distance.ts](../../web/src/features/location/distance.ts) finds the closest bundled city and sorts eligible venues locally by straight-line distance. With permission denied, timeout or unavailability, manual choice remains. No `cinemas/nearby` call is needed. External API consumers can use that separate route with snapped coordinates and a geographic database query. See [scenario 11](27-end-to-end-scenarios.md).

## 7. Request art

[Poster](../../web/src/components/Poster.tsx) receives a reference from the movie record. [images.ts](../../web/src/lib/images.ts) validates the key, appends size and WebP suffix and supplies choices to the browser. A browser hit can avoid the network completely. A miss goes directly to the [image Worker](../../images-worker/src/index.ts). It checks method and path then reads private storage. A missing, malformed, disabled or failed image can show a local placeholder. See [scenario 5](27-end-to-end-scenarios.md).

## 8. Read operational status

[StatusPage](../../web/src/app/%5Blocale%5D/status/page.tsx) uses `serverGetOrNull("status", 300)` with no query. On a cache miss [statusRouter](../../api/src/routes/status.ts) orders enabled cinemas by city and name and concurrently fetches each cinema's latest seven `scrape_runs` by descending start. It combines current health and timestamps with run summaries. The API exposes up to three error summaries per run, each at most 120 characters. The page shows the first in expandable details and renders unknown health in words. Failure yields an unavailable message. This is historical scraper health with caching, separate from `health` and from any live check of a cinema.

[Website](05-frontend-and-website.md) · [Troubleshooting](28-troubleshooting-guide.md) · [Index](README.md)

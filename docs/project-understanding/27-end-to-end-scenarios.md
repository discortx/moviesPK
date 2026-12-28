# 27 · Follow one movie through the system

These stories connect the background jobs to what a visitor can see. Blue Orbit and Sample Hall are invented examples. Times assume a visit on 28 December 2026 in Pakistan. They illustrate code paths, without recording a real request, deployment or job.

## 1. A cinema adds Blue Orbit

A Lahore cinema lists a 7:30 PM show tomorrow. The film can become visible before its picture does.

```mermaid
sequenceDiagram
    participant J as Full job
    participant C as Cinema
    participant T as TMDB
    participant D as MongoDB
    participant R as R2
    J->>C: Allowed listing requests
    C-->>J: Title and screening
    J->>J: Normalize, validate and check volume
    opt No alias and TMDB configured
        J->>T: Search and obtain details if warranted
        T-->>J: Candidates or failure
    end
    J->>D: Upsert movie, screening and applicable aliases
    J->>D: Reconcile unseen shows in covered window
    opt Eligible artwork
        J->>T: Fetch artwork
        J->>R: Check and store missing variants
        J->>D: Publish completed references
    end
    J->>D: Record outcome
```

The diagram follows a writing run with valid screenings. A rejected listing stops before the catalogue changes. Image processing is later than reconciliation.

1. [Runner](../../scraper/src/moviespk_scraper/runner.py) `_run_full` asks the configured [adapter](12-cinema-specific-scrapers.md) for films and shows. Shared responses in that cinema's run context can serve both requests.
2. [Normalization](../../scraper/src/moviespk_scraper/pipeline/normalize.py) makes fields comparable. A 19:30 PKT start corresponds to 14:30 UTC on 29 December. Validation and guards check the batch before matching. Seat observations can be recorded separately.
3. [Matcher.match](../../scraper/src/moviespk_scraper/pipeline/match.py) checks aliases, then the run's title cache. With no match and TMDB configured it searches, scores candidates and can obtain details. In this example the score supports an automatic match. A doubtful identity takes a different path in [TMDB integration](13-tmdb-integration.md).
4. [upsert_cinema](../../scraper/src/moviespk_scraper/pipeline/upsert.py) creates or updates the film and writes showtimes using stable keys. The cinema, movie key, start, hall and format identify this show. Repeating the same acquisition refreshes it. Reconciliation checks the rest of the cinema's covered window.
5. [ImageStep](../../scraper/src/moviespk_scraper/services/images.py) can download, decode, strip metadata, resize and encode WebP files. The largest poster variant supplies a short content hash. A matching existing stem can skip uploads. Otherwise the step checks for each size, uploads missing copies and updates references after completion. A handled failure keeps an older poster or leaves a placeholder.
6. Once a fresh `movies?city=lahore&date=2026-12-29` read sees the enabled venue and active screening, the film qualifies for that date's grid. Today's homepage can still feature other movies. [Cache timing](18-caching-and-performance.md) also affects visibility.

## 2. A visitor opens the site

1. [Home](../../web/src/app/%5Blocale%5D/page.tsx) can be served from a prepared page. Otherwise [CityView](../../web/src/components/CityView.tsx) reads today's national films and cinemas. Next and the API edge can answer from copies before any database access.
2. On a miss, [moviesRouter](../../api/src/routes/movies.ts) groups active upcoming shows at enabled cinemas and loads the matching films. The server reads selected films' showtimes for the hero. [Request lifecycle](08-api-request-lifecycle.md) shows the full sequence.
3. React attaches interactions. The browser requests suitable art from the image host. The page stays national until the visitor navigates. No location prompt is required. A failed list produces unavailable content, a successful empty day can offer tomorrow, and an image failure leaves text usable.

## 3. Change city or date

1. A visitor opens `/movies`, chooses Lahore and presses Tomorrow. [MoviesBrowser](../../web/src/components/MoviesBrowser.tsx) updates the scoped URL and loads the city's available dates. On home the city choice instead navigates to `/lahore`.
2. [CityMovies](../../web/src/components/CityMovies.tsx) checks whether the server list matches. A new city/day pair can trigger the browser rewrite to `/api/v1/movies?city=lahore&date=2026-12-29`. A fresh query result avoids the fetch. On a miss the API groups that calendar day's screenings by film.
3. Genre and language choices filter the received films locally. No matches after filtering can be cleared. A failed request is separate from an empty day. Grid links pass the city but omit the date, so check the next page's day selector.

## 4. Open Blue Orbit and choose a time

1. [Movie detail](../../web/src/app/%5Blocale%5D/movies/%5Bslug%5D/page.tsx) validates the slug. `loadMovie` supplies title, optional original title, certification, runtime, year, up to three meaningful genres, languages, synopsis, optional trailer and artwork. The API combines stored languages with upcoming show languages. Stored metadata comes from the listing and matching process. Long synopses over 160 characters get an expansion control.
2. The browser loads the portrait and any suitable backdrop by reference. [MovieHeroActions](../../web/src/components/MovieHeroActions.tsx) uses browser history or home for Back and system sharing or clipboard support for Share. The showtimes button targets the list. A trailer link leaves the site.
3. `loadShowtimes` prepares unscoped data. [MovieShowtimes](../../web/src/components/MovieShowtimes.tsx) reuses matching data or queries the selected city and date. Cinema names and scrape ages come from venues. Times, format, language, optional hall and link come from showtimes. Distances come from this device. More movies come from the current dated list.
4. [ShowtimeChip](../../web/src/components/ShowtimeChip.tsx) opens the cinema's booking address if present. A time without one is text. No payment is processed here. A missing film leads to a dedicated 404. A missing schedule offers an empty state or retry, depending on the response.

## 5. A poster loads

```mermaid
sequenceDiagram
    participant B as Browser
    participant E as Cloudflare cache
    participant W as Image Worker
    participant R as Private R2
    B->>B: Select a width and check local cache
    opt Need network
        B->>E: GET versioned WebP path
        alt Reusable image
            E-->>B: Image
        else Worker needed
            E->>W: Request
            W->>W: Validate method and URL
            W->>R: Get permitted key
            R-->>W: Object, absent or error
            W-->>E: 200, 404 or 503
            E-->>B: Response with cache instructions
        end
    end
```

The diagram assumes a valid image URL. Invalid paths and nonempty query strings stop before storage.

1. Suppose `poster.key` is `movies/0123456789abcdef01234567/poster-1234abcd`. [posterSources](../../web/src/lib/images.ts) can offer `-w185.webp` and `-w342.webp` for a list. The browser chooses according to layout and display density. A missing base, disabled images or bad key prevents URL creation.
2. The image host comes from the web build. [handle](../../images-worker/src/index.ts) strips `/img/` and gets the key from the bound bucket if a cache has not answered. It streams WebP and labels success immutable for one year.
3. A missing file can give a cacheable 404 for one minute. An R2 exception gives a non-cacheable 503. [Poster](../../web/src/components/Poster.tsx) falls back locally. A new poster hash makes a different URL, even if the old one is still cached.

## 6. The cinema removes the 7:30 PM show

1. Suppose a later 9 PM show is still present. [guard_reason](../../scraper/src/moviespk_scraper/pipeline/reconcile.py) must first accept the new listing. Suspiciously low volume or invalid entries can stop updates.
2. After a successful nonempty upsert, `reconcile` looks at active shows for this venue from now through the latest observed start, inclusive. The missing 7:30 show gets one miss. A second qualifying miss changes it to cancelled. A new sighting resets it to active with zero misses.
3. A disappeared final show beyond the new latest start lies outside that window. A failed or empty run does not count as a routine miss. Cancelled shows drop from fresh public queries, while older pages can still list them. Past shows also disappear from fresh queries before physical deletion.

## 7. The cinema site stops answering

1. [HTTP handling](../../scraper/src/moviespk_scraper/core/http.py) applies host controls and retry limits. An unreachable robots file can block acquisition for the run. A parser that loses the entire schedule can hit the zero-result guard instead.
2. [run_cinema](../../scraper/src/moviespk_scraper/runner.py) logs the outcome. For a failure before upsert, the previous showtimes remain. A writing run with database access records counts and errors through `_report_health`. This is not a transaction rolling back every possible later failure.
3. With alerting configured, a problem can open or update a GitHub issue. Repeated unreachable sites have separate advice from explicit blocking. Existing shows age out of eligibility. Cached pages can lag. [Status](../../web/src/app/%5Blocale%5D/status/page.tsx) exposes shortened history. A recent update at another cinema can mask the issue in a city-wide freshness label.

## 8. TMDB is unavailable

1. A known approved match can still use its stored identity. If refresh is due, [Matcher._refresh](../../scraper/src/moviespk_scraper/pipeline/match.py) catches TMDB errors and remembers the failed refresh for that ID this run. The matched film keeps its existing enrichment.
2. For an unknown title, a service error during search or details returns provisional with a local key and failure marker. The failed search result does not populate the normal title cache. A later lookup can try again. No client configuration instead allows an unmatched local identity.
3. [Upsert](../../scraper/src/moviespk_scraper/pipeline/upsert.py) can retain the film and schedule. Missing art may stay absent. Existing R2 files and cached data remain independently useful. The browser does not ask TMDB for live metadata.

## 9. An hourly job runs

```mermaid
sequenceDiagram
    participant C as Cron Worker
    participant G as GitHub Actions
    participant P as Python runner
    participant D as MongoDB
    C->>G: Dispatch due workflow
    G-->>C: Accepted or rejected
    G->>G: Check repository, group and environment
    G->>P: Run full job
    loop Selected cinemas
        P->>P: Acquire and validate
        opt Writing run with accepted nonempty listing
            P->>D: Update catalogue and reconcile
            P->>P: Process eligible images
        end
        opt Writing run with working database
            P->>D: Record outcome
        end
    end
    P-->>G: Report and exit status
```

The loop summarizes per-cinema work that can overlap in threads. GitHub's own schedule can start a separate invocation. Acceptance of a dispatch only confirms the request reached GitHub successfully.

1. [dueWorkflows](../../cron-worker/src/index.ts) includes the full run each hour. [scrape-full.yml](../../.github/workflows/scrape-full.yml) also has an hourly minute-seven schedule. The shared scrape concurrency group limits overlap with canary work.
2. The workflow selects the environment, prepares Python, Node, locked dependencies and optional Excalibur. It ensures indexes unless dry. Non-main and Excalibur test runs select dev and force dry operation. Dry runs may contact sources.
3. [CLI](../../scraper/src/moviespk_scraper/cli.py) loads configuration and services. Each [runner](../../scraper/src/moviespk_scraper/runner.py) context reuses host controls and per-run caches. Accepted writes follow scenario 1. Failures follow scenario 7. Aggregate image failure checks follow the cinema work.
4. The process reports its outcome. Conditional artifacts include seat evidence and failure debugging. Issues depend on credentials and rules. No step forces an immediate website rebuild. See [the schedule table](16-cron-jobs-and-scheduled-automation.md).

## 10. A developer changes a page

1. A developer can inspect the [web scripts](../../web/package.json) and [test harness](../../web/e2e/serve.mjs) before choosing a local API. A copied production origin can contact real services. The standard browser test harness uses a mock API and intercepted image requests.
2. A pull request touching web files activates [ci-web](../../.github/workflows/ci-web.yml). It checks formatting, linting, types, tests, a build, dependency audit, Playwright and performance. Pushes to main run the web checks too. Failed checks provide evidence to investigate. Repository branch protection is external.
3. The [deployment model](21-deployment-and-infrastructure.md) separates Vercel web and API projects from Worker workflows. A connected preview can test a branch. A main update can lead to production publication under external project settings. A preview label alone does not prove data isolation.
4. A new deployment can ship changed page code with existing API data and image URLs. A build or routing failure is separate from scraper health. Verify the revision, project and selected origins before attributing it to database changes. No deployment was performed here.

## 11. Find a nearby cinema

1. `/near-me` redirects to `/cinemas?near=1` and focuses the location action. [LocationProvider](../../web/src/features/location/LocationProvider.tsx) asks only on a click. It permits a device reading up to ten minutes old, requests no high accuracy and allows ten seconds. Denial, timeout or unsupported geolocation leaves city choice available.
2. [nearestCity](../../web/src/features/location/distance.ts) compares great-circle distances to bundled city centers using a spherical Earth. The closest center supplies the data city. The coordinates and selection stay in memory and, where allowed, browser local storage. Forget clears that choice. This matters on shared devices.
3. [CinemasDirectory](../../web/src/components/CinemasDirectory.tsx) scopes the existing venue list, sorts by straight-line distance for GPS with stable ties, or by name otherwise. A manual city center does not enable GPS distance labels. A URL city can override the saved city. The browser does not send the point to the nearby API. A city slug can still be present in requests.
4. If the original cinema list was unavailable, coordinates alone cannot produce results. Cached venue coordinates can affect distance estimates. Directions open Google Maps with the public destination. Travel time and road distance are outside this website.

## 12. Old records and pictures are cleaned up

1. [Showtime writes](../../scraper/src/moviespk_scraper/pipeline/upsert.py) set expiration seven days after start. [Run history](../../scraper/src/moviespk_scraper/services/health.py) sets expiration 30 days after completion. The [TTL indexes](../../scripts/create_indexes.js) let MongoDB remove expired documents asynchronously when installed.
2. [Canary maintenance](../../scraper/src/moviespk_scraper/pipeline/canary.py) invokes [run_maintenance](../../scraper/src/moviespk_scraper/pipeline/maintenance.py) when a database is available. A movie last showing over 90 days ago with poster, backdrop key or TMDB refresh evidence qualifies for purge. Referenced variants are deleted before metadata is cleared. Missing bucket configuration postpones a purge needing those objects.
3. The film identity survives. Poster becomes null, genres empty and selected enrichment fields disappear. On UTC day one, unreferenced variant stems under `movies/` older than seven days also qualify for cleanup. Usage is counted after cleanup. The actual hook follows canary invocations, so a description of daily work is not a once-per-day lock.
4. Dry runs can count candidates without deleting them. A missed day-one job can leave orphans longer. Cached files can outlive origin removal. Storage deletion and database update are separate operations, so interrupted work needs comparison of references with objects.

## 13. Database or image storage fails

1. [Database connection](../../api/src/db.ts) failures can leave cached pages accessible while new data reads fail. A rejected connection clears the promise for another attempt. The health ping has a separate two-second time budget. A failed scraper write can also obstruct its own database-backed reporting.
2. [API error handling](../../api/src/middleware/errorHandler.ts) prevents a new error being stored as a normal success. Some edge policies request stale-on-error service. Optional server sections can fall back, detail pages can reach an error boundary and browser queries can offer retry. A cached status page cannot prove current database availability.
3. An image-only outage can leave schedules healthy. Existing browser or edge copies may still display, while uncached storage failures yield 503 and placeholders. [Runner image reporting](../../scraper/src/moviespk_scraper/runner.py) separately tracks upload failures.
4. Compare available job summaries, site status, API health observations, affected URL types and deployment configuration for the same environment. Distinguish a specific missing key from a storage exception. Use the [troubleshooting guide](28-troubleshooting-guide.md) before considering any production action.

## 14. Switch to Urdu halfway through browsing

1. [LanguageScript](../../web/src/components/LanguageScript.tsx) preserves the current place in tab storage, writes the preference cookie where permitted and follows the alternate link with history replacement.
2. The [locale layout](../../web/src/app/%5Blocale%5D/layout.tsx) emits Urdu text and direction. The page path has its own cached representation. The underlying movie API can supply the same dataset to both languages.
3. If browser storage is blocked, ordinary links still identify the page language. Remembering the position or preference may fail. Movie titles remain supplied names. See [website behavior](05-frontend-and-website.md).

[Knowledge base](README.md) · [Owner guide](32-project-owner-maintenance-guide.md)

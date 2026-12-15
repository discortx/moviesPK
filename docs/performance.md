# Performance evidence

The single place for performance measurements (plan §3.2 targets). One section per
measurement. Each entry records: **date**, **environment** (dev / preview / prod),
**method or command**, **raw numbers**, **target** and **verdict** (Pass / Fail / Risk).

## 1. API cold start (P1-14)

_Target: cache-miss p95 under 1,500 ms including a cold function start._

### 2026-11-26 15:21 UTC: prod (`https://moviespk-api.vercel.app`), function region `bom1`, Atlas Mumbai

- **Method:** no requests for 21 minutes after the last one, then `GET /api/v1/health`
  (`no-store`, so never cached; it opens the MongoDB connection and pings) from a home
  connection in Pakistan, then 5 more requests 1 s apart. `curl -w` timings.
- **Raw numbers (ms):**

  | Request | Total | TCP connect | TLS done | First byte |
  |---|---|---|---|---|
  | cold | **1,803** | 162 | 289 | 1,789 |
  | warm 1 | 282 | 57 | 177 | 281 |
  | warm 2 | 339 | 55 | 215 | 339 |
  | warm 3 | 275 | 54 | 173 | 275 |
  | warm 4 | 334 | 52 | 216 | 333 |
  | warm 5 | 302 | 73 | 195 | 301 |

- **Reading:** about 290 ms of the cold request is the client's own DNS/TCP/TLS setup;
  the server side (function start + new TLS-authenticated Atlas connection + ping) is
  about 1,500 ms. Warm requests are 275-339 ms end to end.
- **Verdict: Risk.** One cold sample is just over the 1,500 ms target. Mitigating factors:
  the data endpoints (P1-15) are edge-cached for 5-60 min, so a visitor rarely meets a
  cold function on a cache miss; `/health` is the worst case (never cached, always pings).
  Re-measure with more samples on a data endpoint in P1-16 (edge HIT vs MISS) and P4-03.
  If misses stay over target, options in order: keep TTLs/SWR long (already planned),
  trim cold-start imports, then revisit the target with the owner (no paid option, OD4).

## 2. Edge HIT vs MISS latency through the rewrite (P1-16)

_Target: edge-cache hit p95 under 300 ms; miss p95 under 1,500 ms._

### 2026-11-26 16:45 UTC: prod, `https://moviespk-web.vercel.app/api/v1/movies` (rewrite → `moviespk-api`, `bom1`), dev data

- **Method:** 16 distinct URLs never requested before (8 cities × dates 2026-11-30 and
  2026-12-01, `GET /api/v1/movies?city=…&date=…`), each fetched once (MISS), then the same
  16 again (HIT). Client: a home connection in Pakistan, `curl -w`. Passes 1 and 2 used a
  new process (new TCP + TLS connection) per request; pass 3 fetched the 16 HIT URLs over
  one reused connection, as a browser does.
- **Raw numbers (ms, total time):**

  | Pass | `x-vercel-cache` | n | min | median | p95 | max |
  |---|---|---|---|---|---|---|
  | 1: first request, new connection each | 16 × MISS | 16 | 273 | 305 | **523** | 529 |
  | 2: repeat, new connection each | 16 × HIT | 16 | 229 | 271 | 305 | 511 |
  | 3: repeat, one reused connection (first request excluded: 327 incl. handshake) | HIT | 15 | — | **88** | **114** | 170 |

- **Reading:** caching through the cross-project rewrite works (every repeat was a HIT).
  About 200 ms of every pass-2 request is the client's own TCP/TLS handshake; with
  connection reuse a HIT is about 90 ms. The misses were served by warm functions (the
  API had just been used), so they do not cover a cold start (§1).
- **Verdict:** MISS **Pass** (p95 523 < 1,500). HIT **Pass** for browser-like traffic
  (p95 114 < 300); the per-request-handshake p95 (305) is at the target and is dominated
  by the client's connection setup, not by the edge. Re-measure under load in P4-03.
- **Preview check (owner, 2026-11-26 16:43 UTC):** the `moviespk-web` preview of this PR
  (`moviespk-web-git-feat-p1-16-web-shell-….vercel.app`, Vercel Authentication on for
  previews) rendered the city list, and its `/api/v1/cities` returned the JSON list, not a
  Deployment Protection page: the rewrite to the API's production domain works from
  previews too.

## 3. Worker cache and header test (P1-21)

_Target: `Cf-Cache-Status` MISS then HIT; immutable `Cache-Control`; 404/405 behaviour._

### 2026-11-28 11:52 UTC: dev, `https://moviespk-img-dev.moviespk.workers.dev`, real TMDB poster

- **Method:** `scripts/check_image_cache.sh <worker-url> movies/6b08dedc90bcf1349ae4a3ee/poster-2e3986cd-w342.webp`
  (poster uploaded by scrape-full #11). The same poster's very first request, a few
  minutes earlier, returned `MISS` and the next one `HIT`, both with ETag
  `"c57262ed3f17bac62ebe4936645b1ed1"`.
- **Result:**

  | Request | Status | Content-Type | Cf-Cache-Status | Cache-Control | ETag | Verdict |
  |---|---|---|---|---|---|---|
  | poster, 1st | 200 | image/webp | HIT | public, max-age=31536000, immutable | "c57262ed3f17bac62ebe4936645b1ed1" | ok |
  | poster, 2nd | 200 | image/webp | HIT | public, max-age=31536000, immutable | "c57262ed3f17bac62ebe4936645b1ed1" | ok |
  | missing key, 1st | 404 | text/plain; charset=utf-8 | HIT | public, max-age=60 | - | ok |
  | missing key, 2nd | 404 | text/plain; charset=utf-8 | HIT | public, max-age=60 | - | ok |
  | rejected path | 404 | text/plain; charset=utf-8 | HIT | public, max-age=60 | - | ok |
  | query string | 404 | text/plain; charset=utf-8 | HIT | public, max-age=60 | - | ok |
  | POST | 405 | text/plain; charset=utf-8 | - | no-store | - | ok |

- **Also seen:** a cached 404 reported `EXPIRED` once its 60 s had passed, then `HIT`
  again: 404s are cached for exactly their `max-age` (U-CF7).
- **Redeploy with no code change (`cross_version_cache`):** deploy-images-worker run #2
  (`workflow_dispatch`, 2026-11-28; dev live 11:56:22 UTC). The first requests afterwards
  were still `HIT` with `Age: 412`-`422` s, i.e. cached before the redeploy: the cache
  survives deploys.
- **Verdict: Pass** (all P1-21 expectations met).

## 4. Worker load probe (P1-22)

_Target: per §11.3.2 / §7.4.2 forecast; no Error 1027._

### 2026-11-28 11:58:07-12:00:30 UTC: dev, `moviespk-img-dev`, 5 real posters (w342)

- **Method:** one client, sequential, 300 requests round-robin over 5 poster URLs. Paced
  at one request per 200 ms but the Windows loop ran slower: 300 requests in 143 s
  (about 2.1 req/s instead of the planned 5 req/s).
- **Raw numbers:** status 300 × `200`; `Cf-Cache-Status` 300 × `HIT` (100%); latency p50
  63 ms, p95 219 ms, max 339 ms; no 429, no Error 1027.
- **Planned peak for comparison (§7.4.2):** 27,500 requests/day on a peak day, about
  0.32 req/s on average; the probe ran at about 6.5 times that rate.
- **Dashboard (owner, Workers & Pages → `moviespk-img-dev` → Metrics, 16:58-17:01 PKT):**
  **Invocations 0**, Errors 0, CPU time 0 ms, **Workers Cache hit rate 100%**. The 300
  cache HITs never ran the Worker (consistent with C-11: a HIT is served without running
  the Worker).
- **U-CF6:** HITs are not Worker invocations, so only cache misses use the Workers Free
  daily request allowance. Plan §7.4.2 a9 keeps its conservative assumption (every
  request counts) as a safety margin.
- **U-CF4:** the private bucket is reachable only through the Worker; with 0 invocations
  there were 0 R2 Class B reads in the window.
- **Verdict: Pass.** No throttling (no 429/1027), hit ratio 100% (target 95%).

## 5. Lighthouse LCP and JS size (P3-13)

_Target: LCP under 2.5 s (mobile, simulated 4G); landing JS under 200 KB gzipped._

### 2026-11-30 17:04 UTC: local production build (`next build` + `next start`), mock API

- **Method:** `cd web && npx lhci autorun` (`web/lighthouserc.json`; Lighthouse 13.6.0,
  `@lhci/cli` 0.16.1, Chrome on Windows). Mobile form factor, simulated throttling
  (Lighthouse's default slow-4G and 4× CPU), performance category only, 3 runs on `/`,
  median run asserted. The page is served by `web/e2e/serve.mjs` against the mock API
  (`web/e2e/mock-api.mjs`, 22 movies in Lahore, so the home page shows 18 posters), with
  `NEXT_PUBLIC_IMAGE_BASE=http://127.0.0.1:3200/img`: the mock answers every poster with
  the fixture WebP, so LCP includes real image loads but not real poster sizes or
  Worker latency. The same step runs in `ci-web.yml` on every web change.
- **Raw numbers (3 runs):**

  | Run | Perf score | LCP | FCP | TBT | CLS | Script transfer (12 files) | Images |
  |---|---|---|---|---|---|---|---|
  | 1 | 0.99 | 770 ms | 770 ms | 121 ms | 0 | 170,426 B | 18 requests |
  | 2 | 1.00 | 759 ms | 759 ms | 92 ms | 0 | 170,426 B | 18 requests |
  | 3 | 1.00 | 758 ms | 758 ms | 72 ms | 0 | 170,426 B | 18 requests |

  Script transfer is gzipped (`next start` compresses): 170,426 B over the wire,
  541,121 B uncompressed. The two framework chunks are 73.8 KB and 49.4 KB of it.
- **Breach check (acceptance):** ~120 KB of incompressible client JS was added to `/`
  temporarily (then reverted). `lhci autorun` exited 1:
  `resource-summary.script.size failure for maxNumericValue assertion, expected <=204800,
  found 294610`.
- **Verdict:** LCP **Pass** (759 ms median, target < 2,500 ms). JS **Pass** (166 KB of
  200 KB, 83% of the budget: little headroom, so a new client dependency on `/` should
  be checked against this step). Re-measure on a Vercel preview with real posters (P3-14 /
  G3); simulated throttling on localhost does not include the network distance to Vercel
  or the image Worker.

### 2026-12-06 19:10–19:27 UTC (00:10–00:27 PKT): UI redesign PR 1 (tokens and contrast), local, mock API

- **Method:** as above (`cd web && npx lhci autorun`, Lighthouse 13.6.0, HeadlessChrome 158,
  Windows, 3 runs on `/`). Each configuration measured back to back on the same machine.
- **Raw numbers (simulated LCP of the 3 runs; script transfer gzipped):**

  | Configuration | LCP (3 runs) | Script | Font | Assertions |
  |---|---|---|---|---|
  | `main` baseline (4a70bd6) | 2,253 / 2,294 / 2,287 ms; again 2,261 / 2,292 / 2,272 ms | 179,350 B | 0 | pass |
  | Steel tokens + self-hosted Inter, 48 KB (preloaded) | 2,554 / 2,500 / 2,621 ms | 179,350 B | 48,992 B | **LCP fail** |
  | same, `preload: false` | 2,488 / 2,492 / 2,558 ms | 179,350 B | 48,992 B | **LCP fail** |
  | same, Inter subset to 25.6 KB (wght 400–700, Latin) | 2,416 / 2,431 / 2,715 ms | 179,350 B | 26,316 B | **LCP fail** |
  | Steel tokens, system fonts (**shipped in PR 1**) | 2,323 / 2,264 / 2,576 ms (an earlier run: 2,259 / 2,259 / 2,250) | 179,422 B | 0 | pass |

- **Findings:**
  - **The landing page has little LCP headroom.** The baseline is about 2.27 s against the
    2.5 s budget, against 759 ms on 2026-11-30 and 790 ms in P4-02 (2026-12-02).
    - The LCP element is the first grid card's placeholder image (`/placeholder-poster.svg`;
      the mock's first movie has no poster).
    - Its observed LCP is about 210 ms, but the simulation counts every request in flight
      before it, including the 179 KB of script.
    - The Lighthouse version is unchanged. Chrome has updated since the earlier
      measurements, which may explain the jump; this is not yet confirmed.
    - Raising the first card's `fetchpriority` made no difference (tested and reverted).
  - **A web font costs 150–300 ms of simulated LCP**, even at 26 KB and without preload.
    PR 1 therefore uses the system font stack. A self-hosted font waits until the landing
    page's LCP headroom is understood and recovered.
  - **JS headroom:** 179,422 B of 204,800 B leaves 25,378 B (about 24.8 KB) for the redesign's
    client code (ui.md §9 caps).
- **Verdict:** PR 1 **Pass** (LCP median under 2.5 s, JS 179,422 B, CLS 0). **Risk:** the
  landing LCP is near its limit before any redesign JS lands. Investigate before PR 3 (nav
  island) and PR 5 (hero), and re-measure on a Vercel preview with real posters.

### 2026-12-07 14:10–14:16 UTC: UI redesign PR 2 (showtime chips and seat states), local, mock API

- **Method:** as above. `main` (1524489, PR 1 merged) and the branch were measured back to
  back, because the baseline moves with machine load.
- **Raw numbers (simulated LCP of the 3 runs):**

  | Configuration | LCP (3 runs) | Script |
  |---|---|---|
  | `main` 1524489 | 2,432 / 2,411 / 2,421 ms | 179,422 B |
  | PR 2 branch | 2,397 / 2,448 / 2,374 ms | 180,217 B (+795 B) |

- **Verdict:** **Pass**, and PR 2 does not change LCP. JS headroom is now 24,583 B.
- **Risk:** the same `main` build measured 2.25–2.29 s on 2026-12-06 and 2.41–2.43 s today on
  the same machine, so the landing LCP sits within 0.1 s of the 2.5 s gate. This needs fixing
  before PR 3 (nav island) or PR 5 (hero) add client code.

### 2026-12-07 16:10–16:30 UTC: landing LCP fix (`fix/landing-lcp`); correction to the two entries above

- **Correction.** The PR 1 and PR 2 runs above were started without the CI step's environment
  (`NEXT_PUBLIC_IMAGE_BASE=http://127.0.0.1:3200/img`, `NEXT_PUBLIC_SITE_URL`; `ci-web.yml`).
  With no image base, the build runs as if the kill switch were on:
  - every poster is the placeholder SVG, which became the LCP element, and the simulation
    then counted the whole script download;
  - that produced the "about 2.27–2.43 s baseline" and the "near the limit" risk.
  CI was never near its limit: with the CI environment, `main` (b6107f7, PR 2 merged; measured as the identical branch tip) measures
  772 / 760 / 762 ms with the `<h1>` as the LCP element. The Inter font result in the PR 1
  entry was measured the same flawed way and should be re-tested before it is ruled out.
- **The real problem is production.** `npx lighthouse https://moviespk-web.vercel.app/`
  (mobile, simulated 4G, from the developer machine) gave LCP 2,982 / 1,579 / 2,731 ms:
  - the LCP element is the first grid poster from the image Worker;
  - observed TTFB is 500–615 ms;
  - the poster was requested at Low priority, 265–806 ms after the HTML.
- **Cause 1: function region.** Every web response carries `X-Vercel-Id: bom1::iad1`.
  - The edge is in Mumbai, but `moviespk-web`'s functions and ISR cache are in `iad1`
    (Washington): the project kept Vercel's default region, while `moviespk-api` was set to
    `bom1`.
  - Even an `X-Vercel-Cache: HIT` therefore crosses Mumbai → US → Mumbai: TTFB 0.51–0.79 s
    by `curl` from Pakistan.
  - **Owner action:** Vercel → moviespk-web → Settings → Functions → Function Region → `bom1`
    (Mumbai, same as the API and Atlas), then redeploy.
- **Cause 2: the poster request.** Fixed in code:
  - `<link rel="preconnect">` to the image origin (not with the kill switch);
  - `fetchpriority="high"` on the first grid poster only;
  - 2 eager posters instead of 6: the other 4 were off-screen on phones and competed with the
    LCP poster for bandwidth;
  - the "no poster" placeholder is drawn in the page instead of loaded from
    `/placeholder-poster.svg`, so it makes no request and is never an LCP image.
- **A/B on the same machine:** a local build against the real API and the real image Worker
  (`E2E_API_ORIGIN=https://moviespk-api.vercel.app`, prod `NEXT_PUBLIC_IMAGE_BASE`), 5 runs
  each. Localhost TTFB, so this isolates cause 2 from cause 1.

  | Build | LCP (5 runs) | Median |
  |---|---|---|
  | `main` | 3,029 / 3,100 / 2,787 / 3,123 / 3,238 ms | 3,100 ms |
  | fix, 6 eager | 2,787 / 3,230 / 3,165 / 3,117 / 2,647 ms | 3,117 ms |
  | fix, 2 eager (**shipped**) | 2,488 / 2,936 / 2,466 / 3,141 / 2,931 ms | 2,931 ms |

  The CI configuration with the fix measures 773 / 759 / 760 ms, script 181,204 B (+692 B,
  the placeholder markup).
- **Verdict:**
  - The code fix gains about 170 ms (median) under simulated slow 4G, where the poster
    shares bandwidth with 180 KB of script.
  - The region change removes about 450 ms of real TTFB on every page.
  - Re-measure production after both are live.

### 2026-12-07 ~16:45 UTC: production after #167 (LCP fix) and the `bom1` region change

- **Method:**
  - `node web/node_modules/lighthouse/cli/index.js https://moviespk-web.vercel.app/<path>
    --only-categories=performance`: mobile, simulated slow 4G, 5 runs per page, from the
    developer machine in Pakistan;
  - `curl -w` timings for the network split.
- **Region:** `X-Vercel-Id` is now `bom1::<id>`, with no `iad1` hop.
- **Network split (`/lahore`, `curl`):**
  - TCP connect about 145 ms, TLS done about 350 ms, TTFB 0.51–0.54 s on a new connection;
  - on a reused connection TTFB is 171 ms, about one round trip, so server time is about
    25 ms;
  - the remaining TTFB is the machine's network round trip to the Mumbai edge, not Vercel.
- **Lighthouse (LCP element: the first grid poster in every run):**

  | Page | LCP (5 runs) | Median | Observed LCP (unthrottled) | Poster load delay |
  |---|---|---|---|---|
  | `/` before (2026-12-07 morning, 3 runs) | 2,982 / 1,579 / 2,731 ms | 2,731 ms | 1,357–2,326 ms | 265–806 ms |
  | `/` after | 2,249 / 2,109 / 2,700 / 2,073 / 2,931 ms | **2,249 ms** | 904–1,532 ms | 35–260 ms |
  | `/lahore` after | 2,056 / 2,496 / 2,088 / 2,068 / 2,130 ms | **2,088 ms** | 897–1,076 ms | 24–52 ms |

  Performance score 0.93–0.99.
- **Reading:**
  - The poster is now requested right after the HTML: the load delay is mostly 25–50 ms, down
    from 265–806 ms, thanks to the preconnect and `fetchpriority`.
  - Both pages have a median under 2.5 s. Two of the five `/` runs were above 2.5 s.
  - What remains is **element render delay** (300–920 ms): the poster has arrived but paints
    only once the main thread is free of script work (hydration).
  - That is the next lever, and why PR 3 (nav) and PR 5 (hero) must keep client JS small and
    avoid work during hydration.
- **Verdict:** median **Pass** on both pages; the `/` variance is a **Watch**.

### 2026-12-07 ~17:00 UTC: UI redesign PR 3 (nav island), local, mock API, CI env

- **Method:** `npx lhci autorun` with `NEXT_PUBLIC_IMAGE_BASE=http://127.0.0.1:3200/img` and
  `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3100`. `main` (dd13848) and the branch were measured
  back to back.
- **Raw numbers (`/`, 3 runs):**

  | Configuration | LCP (3 runs) | Script |
  |---|---|---|
  | `main` dd13848 | 772 / 759 / 760 ms | 181,204 B |
  | PR 3 branch | 789 / 761 / 762 ms | 169,242 B |

- **The nav island:** one chunk of 26,275 B minified, 8,978 B transferred (8,149 B at gzip -9),
  under the 10 KB cap (ui.md §2.7). The total script still fell by 11,962 B. Turbopack split
  the shared chunks differently, so that saving is not from the nav itself.
- **Motion (4× CPU slowdown, frame times over 900 ms per action):** expand, collapse, search
  close and the city menu had no frame over 17 ms. Opening search had one 33 ms frame, the
  first one (React renders the field and starts loading the city lists). No long animation
  frames.
- **Verdict:** **Pass.** LCP is unchanged (the h1), and JS headroom is now 35,558 B.

### 2026-12-07 ~18:30 UTC: UI redesign PR 4 (city page), local, mock API, CI env

- **Method:** as for PR 3, on `/` and `/lahore`. `main` (ce6ed77) and the branch measured back
  to back.
- **Raw numbers (3 runs each):**

  | Configuration | `/` LCP | `/lahore` LCP | Script | CLS |
  |---|---|---|---|---|
  | `main` ce6ed77 | 779 / 762 / 762 ms | 2,491 / 2,492 / 2,491 ms | 169,242 B | 0 |
  | PR 4 branch | 852 / 814 / 768 ms | 811 / 827 / 815 ms | 172,339 B (+3,097 B) | 0 |

- **Finding:** the first branch build had `/lahore` at 2.51–2.52 s. Its LCP element was the
  new "Showtimes may be out of date" bar (the mock data is always stale), which appeared
  only after hydration (about 380 ms render delay). The bar and the per-cinema stale notes now
  take the server's render time (`renderedAt`), so the verdict is in the page HTML, and the
  browser re-judges it with its own clock. `main`'s `/lahore` element was not investigated.
- **Posters on the first screen of a city page:** 12 in the grid and 3 in the rail (15 of the
  18-poster budget; the hero's 3 arrive in PR 5).
- **Verdict:** **Pass** on both pages. JS headroom is now 32,461 B.

### 2026-12-07 ~20:00 UTC: UI redesign PR 5 (city hero), local, mock API, CI env

- **Method:** as for PR 4. `main` (6fea70c) and the branch measured back to back.
- **Raw numbers (3 runs each):**

  | Configuration | `/` LCP | `/lahore` LCP | Script | CLS |
  |---|---|---|---|---|
  | `main` 6fea70c | 935 / 828 / 841 ms | 854 / 817 / 823 ms | 172,339 B | 0 |
  | PR 5 branch | 925 / 880 / 826 ms | 880 / 842 / 788 ms | 173,488 B (+1,149 B) | 0 |

- **The hero's JS** is 1,149 B transferred, slightly over the 1 KB target in ui.md §3.2. That
  figure includes the slide markup, which is client-rendered with the rest of the programme;
  the carousel logic itself (two `scrollBy` buttons and a scroll counter) is a few lines.
- **LCP element:** unchanged (the h1 or the warning bar). The mock posters are flat colour,
  which Chrome does not count as LCP candidates, so in production the hero's first poster
  (eager, `fetchpriority=high`, preconnected) may become the LCP element. Re-measure
  production after merge.
- **Motion (4× CPU slowdown):** "Next movie" (smooth `scrollBy`) had one 33 ms frame in 60;
  the rest were at or under 17 ms.
- **Posters on a city page:** hero 3 + grid 12 + rail 3 = 18, the budget.
- **Verdict:** **Pass.** JS headroom is now 31,312 B.

### 2026-12-07 ~23:45 UTC: UI redesign PR 6 (remaining pages), local, mock API, CI env

- **Method:** as for PR 4, with `/movies/hexed` and `/cinemas/cinestar-township-lahore`
  added. `main` (6911355) and the branch measured back to back, 3 runs each.
- **Raw numbers:**

  | Configuration | `/` LCP | `/movies/hexed` LCP | `/cinemas/…` LCP | Script (`/`, movie, cinema) |
  |---|---|---|---|---|
  | `main` 6911355 | 845 / 874 / 887 ms | 2,582 / 2,585 / 2,680 ms | 946 / 948 / 970 ms | 173,488 / 171,821 / 170,457 B |
  | PR 6 branch | 821 / 830 / 853 ms | 2,564 / 2,666 / 2,668 ms | 759 / 923 / 2,749 ms | 173,555 / 172,707 / 170,779 B |

- **Movie page LCP is about 2.6 s on both.** The LCP element is the booking reminder, which
  appears only after the browser loads the showtimes. The mock posters are flat colour, so
  Chrome does not count the high-priority hero poster; with a real poster, the poster should
  be the LCP element. Already true on `main`; CI budgets only `/`. Check on a Vercel preview
  with real posters, and if it holds there, render the reminder in the server HTML.
- **Cinema page:** median 923 ms. One run at 2,749 ms had the same late element (the
  reminder, under client-loaded showtimes).
- **JS:** +67 B on `/`, +886 B on the movie page, +322 B on the cinema page.
- **Posters:** movie page 1 (hero); cinema page at most 12, w185 only; Near me none (text
  only, showtimes load per cinema when opened); search at most 18, w185.
- **Verdict:** **Pass** on the CI budget (`/`). Movie page LCP still needs checking with
  real posters.

### 2026-12-09 ~16:30 UTC: Figma redesign PR 1 (foundations: Manrope), local, mock API, CI env

- **Method:** `cd web && npx lhci autorun` with `NEXT_PUBLIC_IMAGE_BASE=http://127.0.0.1:3200/img`
  and `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3100` (the CI step's environment), 3 runs on `/`.
- **Change:** Manrope, one variable file, Latin subset, self-hosted by `next/font`,
  `display: swap` with next/font's size-adjusted fallback; plus CSS-only tokens and classes.
- **Raw numbers:** LCP 776 / 772 / 797 ms; CLS 0 in all runs; font transfer 25,194 B.
  The PR 6 entry above measured `main` at 845–887 ms on `/`; the PR 5 baseline was
  760–773 ms. Lighthouse assertions pass.
- **Reading:** this re-tests the 2026-12-06 font result that the 2026-12-07 correction voided.
  With the CI environment, a 25 KB web font leaves `/` far inside the 2.5 s budget, and the
  swap causes no layout shift.
- **Verdict:** **Pass.**

### 2026-12-12 11:38–11:48 UTC: production, city hero backdrop as LCP (audit F-007)

- **Method:**
  - `node web/node_modules/lighthouse/cli/index.js https://moviespk-web.vercel.app/<path>
    --only-categories=performance`: mobile, from the developer machine in Pakistan;
  - 5 runs per page with simulated throttling (the default), then 3 per page with
    `--throttling-method=devtools` (applied throttling), to see the real request timeline.
- **Raw numbers (simulated):**

  | Page | LCP (5 runs) | Median | FCP | Score |
  |---|---|---|---|---|
  | `/` | 3,703 / 3,627 / 3,369 / 3,293 / 3,445 ms | **3,445 ms** | 1.6–1.7 s | 0.66–0.84 |
  | `/lahore` | 3,394 / 3,522 / 3,544 / 3,449 / 3,191 ms | **3,449 ms** | 1.6–1.7 s | 0.82–0.91 |

  Devtools throttling: `/` 3,305 / 3,338 / 3,323 ms, `/lahore` 3,434 / 3,069 / 3,363 ms.
  Unthrottled (observed) LCP is about 1.2–1.5 s. All 16 runs are over the 2.5 s target.
- **What changed since 2026-12-07** (median 2,249 ms on `/`, 2,088 ms on `/lahore`): the LCP
  element is no longer a grid poster but the city hero's first backdrop
  (`section.hero img.hero-backdrop`, 412×364 CSS px at DPR 1.75).
  - The browser picked `backdrop-…-w780.webp`, 74 KB. A 3× phone picks w1280 or w1920.
  - LCP split (devtools): TTFB about 840 ms, resource load about 2,140 ms, render delay
    about 250 ms.
  - The backdrop loads at the same time as the CSS (13 KB), the preloaded font (24 KB) and
    about 170 KB of script, and shares the throttled bandwidth with them. The posters start
    only after it.
- **Why CI did not catch it:** the CI Lighthouse runs on the mock API, whose images are flat
  fixtures (LCP about 770 ms, the `<h1>`).
- **Why a smaller srcset entry alone does not help:** the browser picks from a srcset by
  `sizes` × pixel density (412 × 1.75 ≈ 720 px → w780; at 3×, 1,236 px → w1280). Phones must be sent to
  a small file with a `<picture>` source.
- **Encoding test** (real production backdrops, KB):

  | Film | w780 q80 (today) | w640 q80 | w480 q80 | w640 q65 | w480 q65 |
  |---|---|---|---|---|---|
  | `avengers-endgame-encore` | 74 | 53 | 32 | 38 | 23 |
  | `curse-of-crom-2` | 9 | 7 | 5 | 5 | 3 |
  | `godzilla-minus-zero` | 35 | 26 | 16 | 18 | 11 |
  | `hexed` | 65 | 47 | 29 | 35 | 21 |

  Rendered at phone size under the hero's shade, w640 q65 looked like today's w780 q80;
  w480 was visibly softer.
- **Fix (`perf/hero-lcp`):** a w640 phone copy at quality 65 (about half the bytes of w780),
  served to screens under 640px through a `<picture>` source. The scraper adds it to
  stored backdrops on their next run (one PUT each; the key is unchanged), and the web asks
  for it only when the backdrop says `phone: true`.
- **Local A/B** (`next build` + `next start` on the branch, the real API, `/lahore`; a
  throwaway build flag pointed the phone source at a local copy of one backdrop, so A and B
  differ only in its bytes; C is the code before this change):

  | Build | Simulated LCP (5 runs) | Median | Devtools-throttled LCP (3 runs) | Median |
  |---|---|---|---|---|
  | C: before (w780 from the Worker, 74 KB) | 3,088 / 2,991 / 3,012 / 3,109 / 2,853 ms | 3,012 ms | – | – |
  | A: phone source, w780 q80 (76 KB) | 3,237 / 3,159 / 3,249 / 3,213 / 3,199 ms | 3,213 ms | 3,389 / 3,087 / 3,652 ms | 3,389 ms |
  | B: phone source, w640 q65 (40 KB) | 3,082 / 3,024 / 3,121 / 3,187 / 3,074 ms | 3,082 ms | 2,628 / 2,697 / 2,732 ms | **2,697 ms** |

  - Devtools throttling (applied, so closer to a real phone): the backdrop finishes at
    about 2.1 s instead of 3.0–3.5 s, and LCP falls by about 700 ms.
  - Simulated throttling (Lighthouse's default, and the CI budget) moves only about 130 ms.
    In the unthrottled pass the simulation starts from, the first paint comes after the
    scripts have run (they arrive in a few ms locally), so the simulation puts all
    ~170 KB of script on the LCP path and the image's bytes barely matter.
  - A Playwright probe (slow 4G, 4× CPU, applied) agrees: first paint 1.2–1.4 s and LCP
    about 1.45 s, right when the image finishes, while the scripts finish at 4.4–4.6 s. The
    scripts do not hold the paint back on a throttled load.
- **Verdict:** **Fail** on production (median 3.4 s simulated). The phone copy is worth
  about 0.7 s on a throttled phone, which leaves LCP just above 2.5 s (2.7 s locally). The
  simulated score needs the script on the LCP path reduced too. Re-measure production once
  the fix is live and the scraper has added the phone copies.

### 2026-12-14 ~18:00–18:40 UTC: `fetchpriority` placement (design.md Δ7, U3), local build, real API and images

- **Question:** design.md Δ7 (after plan §11.3.4) puts `fetchpriority="high"` only on the
  movie page's poster. Live code puts it on each page's real LCP image (the city hero's first
  backdrop; the movie page's backdrop when it has one, else its poster; the first grid poster
  when there is no hero). Which is faster?
- **Method:** `next build` + `next start` on this machine against the production API
  (`E2E_API_ORIGIN=https://moviespk-api.vercel.app`) and the production image Worker.
  Lighthouse 13.6, mobile, 5 runs per cell, in simulated and devtools throttling. Pages:
  `/` and `/movies/spider-man-brand-new-day-2026` (has a sharp backdrop). Both builds also
  had the hero changes below. Variant A = live placement; variant B = Δ7.
- **Raw numbers (LCP, ms):**

  | Page, throttling | A: on the LCP image | B: Δ7, movie poster only |
  |---|---|---|
  | `/`, simulated | 2,844 / 2,976 / 3,002 / 2,899 / 3,299 (median **2,976**) | 3,511 / 3,298 / 3,333 / 3,459 / 3,207 (median **3,333**) |
  | `/`, devtools | 2,596 / 2,572 / 2,553 / 2,537 / 3,187 (median **2,572**) | 3,601 / 3,639 / 3,478 / 3,334 / 3,528 (median **3,528**) |
  | movie, simulated | 3,153 / 3,105 / 3,228 / 2,982 / 3,004 (median **3,105**) | 3,364 / 3,490 / 3,408 / 3,183 / 3,258 (median **3,364**) |
  | movie, devtools | 2,416 / 2,541 / 2,342 / 2,455 / 3,084 (median **2,455**) | 3,448 / 2,817 / 2,412 / 2,478 / 3,435 (median **2,817**) |

- **Reading:** the LCP element is the backdrop on both pages in both variants. Without high
  priority it competes with the stylesheet, scripts and font for the throttled link: in the
  devtools runs its load took about 1.25 s even with priority.
- **Verdict:** keep A (high priority on each page's actual LCP image). Δ7 is withdrawn; plan
  §11.3.4's "only the movie hero poster" wording needs the owner's amendment.
- **Same build, also changed (2026-12-14):** the city hero now fetches only the next slide's
  image after page load (each later one when the slide before it comes up), instead of all
  four at once; and its `sizes` is the hero card's width, not `100vw`. At the production
  sizes measured the same day (backdrop w640 25 KB, w1280 100 KB, w1920 178 KB) that removes
  up to about 75 KB on a phone and up to about 530 KB on a desktop from the moments after
  load, when the posters below the hero are loading. It does not change LCP.

### 2026-12-15 ~20:00–22:30 UTC: city page hydration (audit F-007's next lever), local build, real API and images

- **Question:** how much of the city page's main-thread time is its own hydration, and can it
  be cut?
- **Method:** `next build` + `next start` against the production API and image Worker;
  Lighthouse 13.6 mobile, 5 runs per cell, simulated and devtools throttling. Medians.
- **Finding 1, the ceiling:** `/about` (almost nothing to hydrate) against `/` on the same
  build, devtools throttling: first paint 2,371 vs 2,986 ms, script evaluation 1,189 vs
  1,558 ms. React and the Next.js router are about 120 KB of the 190 KB of script on every
  page, so hydrating less can only ever win the difference.
- **Finding 2, the cause:** `CityProgramme` read the URL with `useSearchParams` inside a
  Suspense boundary. On a statically rendered page Next skips that boundary on the server
  (`<!--$!-->` in the HTML) and the browser builds it from scratch: the day tabs, filters,
  poster grid and cinemas were thrown away and rebuilt, then laid out and painted again. On
  `/`, the main thread spent 3.4 s on "Other", 1.8 s on rendering and 1.6 s on style and
  layout (devtools), against 0.5, 0.1 and 0.6 s on `/about`. Switching off the hero's visual
  effects (bar blur, shadows, progress line, extra slides) one at a time changed neither
  first paint nor long tasks.
- **Change:** `useUrlQuery` (web/src/features/url/useUrlQuery.tsx): only an empty reader sits
  in the client-only boundary; the programme hydrates the server's HTML with no query and
  gets the URL's query in a layout effect. An e2e test checks that no `<!--$!-->` block holds
  the grid.
- **Raw numbers (medians, ms; before → after):**

  | Page, throttling | TBT | Script evaluation | First paint | LCP |
  |---|---|---|---|---|
  | `/`, simulated | 1,278 → **550** | 1,522 → 1,058 | 946 → 914 | 3,352 → 3,169 |
  | `/`, devtools | 694 → **360** | 1,558 → 1,237 | 2,986 → 2,828 | 3,213 → 2,928 |
  | `/lahore`, simulated | 787 → **512** | 1,276 → 1,098 | 912 → 912 | 3,138 → 3,599 (runs 3,039–4,455) |
  | `/lahore`, devtools | 543 → **357** | 1,471 → 1,316 | 2,903 → 2,709 | 3,003 → 2,837 |

  A second harness (Playwright, 4x CPU, 562.5 ms RTT, 1.6 Mbps, 7 runs) agreed on long tasks:
  `/` 609 → 443 ms, `/lahore` 562 → 393 ms. Its LCP followed the hero image's arrival from the
  real Worker (2.6–4.0 s between runs), so it could not settle LCP.
- **Verdict:** main-thread blocking roughly halved; LCP 0.17–0.29 s better under devtools
  throttling; `/lahore` simulated LCP noisy (one run at 4.5 s). The city page's own hydration
  cost is now about what `/about` has (home's script evaluation is below `/about`'s baseline),
  so the remaining LCP is the image's download sharing the link with ~190 KB of framework
  script, not page hydration.

## 6. Load test p95 hit/miss (P4-03)

_Target: as §3.2 (edge-cache hit p95 < 300 ms; miss p95 < 1,500 ms); quota projection inside Hobby and Workers Free limits._

### 2026-12-02 15:10 UTC: prod (`https://moviespk-web.vercel.app`, production data `moviespk`)

- **Method:** a paced Node script (`fetch`, one keep-alive connection, sequential, 2 req/s)
  from a home connection in Pakistan, through the site's `/api` rewrite (the browser's
  path). Not `autocannon`: it cannot send each URL once (needed for misses), and in P3-03
  a burst of about 7 req/s from one IP was challenged by Vercel's platform protection, so
  traffic was kept browser-like. Misses: **120 URLs never requested before** (10 cities ×
  8 dates `/api/v1/movies?city&date`, 5 cinemas × 8 dates
  `/api/v1/cinemas/:id/showtimes?date`), each fetched once; hits: the same 120 again;
  pages: `/`, `/lahore`, `/karachi`, `/islamabad`, `/about` × 4. Total time including the
  body; 260 requests, all `200`.
- **Raw numbers (ms):**

  | Pass | `x-vercel-cache` | n | min | p50 | p95 | max |
  |---|---|---|---|---|---|---|
  | API, first request of each URL | 120 × MISS | 120 | 102 | 122 | **452** | 577 (the very first request) |
  | API, the same URLs again | 120 × HIT | 120 | 85 | 105 | **213** | 590 |
  | Pages, first request at this edge | 5 × PRERENDER | 5 | 570 | 615 | 884 | 884 |
  | Pages, repeats | 15 × HIT | 15 | 75 | 117 | 1,044 | 1,044 (two ~1 s samples in one pass; ~120 ms on the next passes) |

- **Reading:** misses go to warm functions in `bom1` next to Atlas Mumbai, so a miss costs
  only about 20 ms more than a hit at the median. A page's first request at an edge
  location is served from the ISR store (PRERENDER, ~0.6 s); after that, ~0.1 s.
- **Verdict: Pass.** HIT p95 213 ms < 300; MISS p95 452 ms < 1,500 (a cold function start, §1,
  can still add about 1.5 s to a rare miss).

### 2026-12-02 15:14 UTC: production image Worker (P1-22 sanity subset)

- **Method:** 50 requests, 5 production poster URLs (w342) round-robin, one per 200 ms.
- **Raw numbers:** 50 × `200`; `cf-cache-status` 48 HIT, 2 MISS (first request of two
  posters); p50 14 ms, p95 214 ms, max 985 ms; no 429, no Error 1027.
- **Poster sizes (production bucket, 12 movies, all three variants):** w185 9.3 KB, w342
  24.4 KB, w780 98.9 KB = **132.6 KB per movie** (plan a7: 200 KB; P1-23 dev: 149.6 KB);
  largest object 192 KB (cap 1 MB).
- **Verdict: Pass.**

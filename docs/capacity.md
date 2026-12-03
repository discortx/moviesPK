# Capacity and usage log

The usage log for plan §7.4.3 item 6, §18.2 (monthly check) and P4-03. One row per observation. The forecast column comes from plan §7.3 and §7.4.2 (planning estimates at 50,000 page views/month); actual values start in P4-03.

**Rule:** any resource above **50%** of its limit (planning average) triggers the follow-up in plan §7.3 (Vercel) or §7.4.2 (Worker/R2) before launch.

| Date | Period | Resource | Limit | Forecast | Actual | % of limit | Source | Observations | Follow-up (owner) |
|---|---|---|---|---|---|---|---|---|---|
| 2026-11-25 | month | R2 storage | 10 GB-month | ≈ 0.1 GB | | 1.0% (forecast) | plan §7.4.2 | 300 movies × 200 KB + 50% orphans + dev | |
| 2026-11-28 | first run | R2 storage per movie (dev) | 1 MB per object cap | 200 KB (plan a7) | 149.6 KB (w185 10.0, w342 26.0, w780 113.6; max object 199 KB) | n/a | scrape-full #11 (`moviespk-dev`), measured through `moviespk-img-dev` | 10 matched movies, 30 objects, all `200 image/webp` | keep a7 (inside ±50%) |
| 2026-11-25 | month | R2 Class A (writes) | 1,000,000 | ≤ 1,000 | | 0.1% (forecast) | plan §7.4.2 | Only the scraper token can write | |
| 2026-11-25 | month | R2 Class B (reads) | 10,000,000 | ≈ 70,000 (worst 901,000; hard bound 3.1M) | | 0.7% (forecast) | plan §7.4.2 | Bounded by the Workers Free daily limit | |
| 2026-11-25 | peak day | Worker requests | 100,000/day | 9,167 average; 27,500 peak | | 9.2% avg / 27.5% peak (forecast) | plan §7.4.2 | Over the limit → placeholders, no bill | |
| 2026-11-25 | month | Vercel function invocations | 1,000,000 | ≥ 75,000 | | 7.5% (forecast) | plan §7.3 | Rises with edge-cache misses; measure in P4-03 | |
| 2026-11-25 | month | Vercel other Hobby quotas (Active CPU, Fast Data Transfer, CDN requests, ISR) | per Hobby plan | not forecast | | | plan §7.3 | Record from the Usage page in P4-03 | |
| 2026-11-25 | peak | Atlas operations | 100 ops/s | < 20 ops/s during `full` | | < 20% (forecast) | plan §7.3 | Bulk writes | |
| 2026-11-25 | total | Atlas storage | 512 MB | < 30 MB | | < 6% (forecast) | plan §7.3 | `scrape_runs` 30-day TTL | |
| 2026-11-25 | month | Actions minutes | free for public repos | 1,500–3,000 min | | n/a | plan §7.3 | | |

## P4-03 projection at 50,000 page views/month (2026-12-02)

Plan §7.3 and §7.4.2 recomputed with **measured** inputs (`docs/performance.md` §6, the P4-02
live pass). Unchanged planning assumptions: page mix a2, browser-cache share a4 (50%),
Workers Caching miss ratio a5 (25%), 300 movies retained (a6), every Worker request counts
(a9).

**Measured inputs**

| Input | Plan | Measured (production, 2026-12-01/02) |
|---|---|---|
| Posters per page view, `/` and `/[city]` | 18 | 16 (`/`, `/lahore`), 8 (`/karachi`), 3 (`/islamabad`); 16 used |
| `/movies/[slug]` | 1 | 1 |
| `/cinemas/[id]` | 12 | 7 |
| `/near-me`, `/search` | 18 | search 2; near-me not measured (needs a location), 18 kept |
| Average poster requests per view (a3) | 10.55 → 11 | 0.40×16 + 0.35×1 + 0.10×7 + 0.10×18 + 0 = **9.25** |
| Bytes per movie (a7) | 200 KB | **132.6 KB** (12 production movies) |

**Projection**

| Resource | Arithmetic | Result | % of limit | Plan |
|---|---|---|---|---|
| Worker requests, average day | 50,000 × 9.25 × 0.50 ÷ 30 | **7,708/day** | **7.7%** of 100,000 | 9.2% |
| Worker requests, peak day (3×) | 7,708 × 3 | 23,125/day | 23.1% | 27.5% |
| Worker requests, worst case average (18 posters, no browser cache) | 50,000 × 18 ÷ 30 | 30,000/day | 30.0% | 30.0% |
| R2 storage | 300 × 132.6 KB = 39.8 MB; + 50% orphans = 59.7 MB; + dev 3 MB | ≈ 63 MB | **0.6%** of 10 GB | 1.0% |
| R2 Class A | as plan (writes do not depend on traffic) | ≤ 1,000 | 0.1% | 0.1% |
| R2 Class B, planning | 50,000 × 9.25 × 0.50 × 0.25 + 1,000 scraper HEADs | ≈ 58,800 | **0.6%** of 10M | 0.7% |
| Vercel function invocations, upper bound | every page view regenerates its page (1) and misses every browser API call (≤ 2 on average: movie pages 1, near-me 1 + one per cinema, search 1, city and cinema pages 0) → ≤ 3 × 50,000 = 150,000; + health check 24/day × 3 calls × 30 = 2,160 | ≤ 152,000 | **≤ 15.2%** of 1M | ≥ 7.5% |

The real Vercel figure is far below the bound: pages regenerate at most once per 300 s per
page and API answers are edge-cached for 300 s, so invocations grow with the number of
distinct pages and URLs, not with views. The dashboards (below) give the measured baseline.

**Verdict (forecast):** every Worker and R2 figure is under 25%; the Vercel upper bound is
under 50%. No Z3 tightening needed.

### Measured usage at P4-03 (dashboards read by the owner, 2026-12-02)

Traffic so far is development, tests, CI health checks and the P4-03 load test; there are
no real users yet. These are the baseline, not a 50k-view month.

| Resource | Period | Measured | Limit | % | Source |
|---|---|---|---|---|---|
| Vercel function invocations, `moviespk-web` + `moviespk-api` | 30 days to 2026-12-02 | 1.3K + 2.1K = **3.4K** | 1,000,000/month | **0.34%** | Vercel Usage (per project) |
| Vercel CDN requests | 30 days | web 6.1K, api 3.3K | per Hobby plan | tiny | Vercel Usage |
| Vercel Fast Data Transfer / Fast Origin Transfer | 30 days | web 46.68 MB / 16.35 MB; api 7.44 MB / 4.55 MB | per Hobby plan | tiny | Vercel Usage |
| Vercel ISR reads / writes (web) | 30 days | 1.4K / 603 | per Hobby plan | tiny | Vercel Usage |
| Vercel Fluid Active CPU / provisioned memory | 30 days | web 2 m 4 s / 0.15 GB-h; api 3 m 54 s / 0.24 GB-h | per Hobby plan | tiny | Vercel Usage |
| Vercel Build CPU minutes | 30 days | web 7 h 34 m, api 7 h 14 m (every PR builds a preview of both projects) | per Hobby plan | n/a | Vercel Usage |
| Atlas operations | 7 days | peak **≈ 0.6 ops/s** (primary, 2026-12-01; the hourly scrape) | 100 ops/s | **< 1%** | Atlas Metrics → Opcounters |
| Atlas data size | now | **144.64 MB** of 512 MB (28%): `sample_mflix` 141.30 MB storage (MongoDB's sample dataset, loaded at cluster creation); MoviesPK `moviespk` 290.82 KB + `moviespk_dev` 442.37 KB | 512 MB | **28%** total, **0.14%** MoviesPK | Atlas Data Explorer |
| Worker `moviespk-img` | 7 days | **130 invocations** (cache misses only), Workers Cache hit rate 63.69%, 0 errors, median CPU 0.78 ms | 100,000/day | < 0.2% on any day | Cloudflare Worker Metrics |
| R2 Class A / Class B | month to 2026-12-02 | **504 / 436** | 1M / 10M | 0.05% / 0.004% | Cloudflare Billing → Billable usage |
| R2 storage | month | 0 GB-months (rounded; dev 63 objects 2.97 MB; prod new) | 10 GB-month | ≈ 0% | Billable usage; R2 overview |
| R2 bandwidth | 30 days | download 4.75 MB, upload 10.5 MB | free egress | n/a | R2 Metrics |
| Cloudflare usage cost | month | **$0.00** | $1 alert | — | Billable usage |

**Atlas note:** the forecast (< 30 MB) holds for MoviesPK's own data (0.7 MB). The 28% is the
`sample_mflix` sample database, which MoviesPK never uses. Dropping it (Atlas → Data
Explorer → `sample_mflix` → Drop database) frees 141 MB; recommended but optional.

**P4-03 verdict:** every measured value and every projection at 50,000 page views/month is
under 50% of its limit (Vercel ≤ 15.2% bound, Worker 7.7% average / 23.1% peak, R2 ≤ 0.6%,
Atlas MoviesPK data 0.14%). No Z3 tightening.

## Monthly R2 and Z1 check (plan §18.2; template from P0-11)

Copy this block once a month (driven by the keepalive maintenance issue, P2-06), fill it in, and add the usage numbers as rows in the table above.

```markdown
### Monthly check YYYY-MM (by <owner>, date YYYY-MM-DD)

Z1 (accounts)
- [ ] Cloudflare: payment method present, **only the R2 subscription** (Billing → Subscriptions)
- [ ] Cloudflare: Workers plan = **Free**; no zone; no other product
- [ ] GitHub, Atlas, Vercel, TMDB: no payment method

R2 usage (Cloudflare dashboard → R2 → Metrics, previous calendar month)
- Storage (GB-month): ____ / 10 (____%)
- Class A operations: ____ / 1,000,000 (____%)
- Class B operations: ____ / 10,000,000 (____%)
- Invoice: $____ (expected $0; any charge → open an issue and explain it)
- [ ] `moviespk-prod` and `moviespk-dev` still private (no `r2.dev`, no custom domain, no CORS)

Worker
- Peak-day requests: ____ / 100,000 (____%) on YYYY-MM-DD
- [ ] Budget alert still configured ($1, includes R2)

Follow-up: none / <issue link>
```

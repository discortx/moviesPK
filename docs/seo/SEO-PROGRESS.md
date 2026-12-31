# Finding register

Revision 5bdfe00 on fix/seo-reliability. Paths below use web/src unless stated. All fixes are local candidates. Production acceptance remains pending on every row. A passing fixture proves only the behavior it exercises. Timing, owner policy and actual search inclusion require separate evidence. See SEO-VERIFICATION.md for executions and failures.

|CKW|Original issue and cause|Local disposition and files|Checks and evidence|Owner gate beyond deployment|
|---|---|---|---|---|
|01|Former host no longer routes, alias ownership unknown|Blocked. SEO-BLOCKERS and scripts/seo-redirects.test.mjs define host-only mapping|Mapping fixtures pass, live one-hop acceptance open|Verify rights, alias, history and approve edge changes|
|02|Visibility loss, precise initiating cause unknown|Investigated outside Git. Private recovery ledger separates coverage and exposure|Authenticated stored state, daily series, Git and Chrome comparison. Recovery unmeasured|Historical logs, manual live tests and later comparisons|
|03|Cached details exposed passed starts|Local fix in detail pages, schedule.ts, showtime components and useScheduleClock|Exact expiry, invalid dates, midnight, JSON-LD and booking tests|Check cold cache and function budget|
|04|Stale relative hero time in prerender|Local fix in Hero and schedule clock. Neutral initial label then actual future start|City tests including tomorrow, clock rollover|Inspect first response before hydration|
|05|Cinema programme depended on hydration|Local fix in cinema page, CinemaShowtimes and CinemaProgramme. Default content outside URL reader boundary|Cinema unit and seo-reading browser tests|Compare live HTML and disabled scripting|
|06|Failed sitemap feeds became empty arrays|Local fail-closed lib/sitemap.ts (app/sitemap.ts until 2026-12-31). Validate arrays and keys and propagate failures|SEO fixtures reject bad keys and partial failures. Verify ISR separately|Confirm actual Vercel stale behavior and cold build|
|07|Partial ingestion despite green global health|Partial. Expose listed count in api/src/routes/status.ts and separate states in lib/schedule.ts. No inference about inaccessible inventory|API integration and scraper reconciliation tests. Adapter recovery unproven|Obtain source permission and investigate failed operators individually|
|08|Successful run presented as current despite old data|Local age check in status page, StaleNote, messages and schedule helper|Old, partial, empty, missing and fresh payload fixtures|Confirm acceptable per-source thresholds|
|09|Static copy implied current schedules|Revised movie and cinema metadata and pages.en/ur, avoid inventory guarantees|Movie, cinema, info and SEO tests|Review search snippets after recrawl|
|10|Tomorrow-only film and pagination could hide links|Hidden poster links past Show more in MovieGrid, and a poster row in movies/page for tomorrow-only films|Validate both language hubs against XML after release|Repeat graph at evening rollover|
|11|Parameter navigation multiplies variants|Partial. filters.ts normalizes key order and language values. Preserve intentional context, clean XML and self-canonicals|City filters, language journey and SEO tests. No proof of bot waste|Review logged crawl demand before changing routing|
|12|Layout shifts while client query loads|Partial. CityMovies reserves loading space|Flow and lab checks. No field acceptance claim|Retest mobile cold session windows|
|13|Mobile hero paint delayed|Partial. Hero uses responsive sources and first-slide priority|Image budgets and lab. CDN and field latency remain open|Verify real image variants and timings|
|14|Truncated PG1 propagated to markup|Local certification guard in schedule.ts, lib/seo and visible facts|Snapshot and valid/invalid fixtures|Confirm original operator classification|
|15|Urdu metadata reused English prose|Localized page copy and movie fallback in page modules|Metadata and language tests|Native editorial review|
|16|Generic movie directory title|Localized market and purpose in messages and movies/page metadata|SEO titles and route headings. Preserve short navigation labels|Check rendered snippet and H1|
|17|Short discovery window versus persistent slug|Partial. Two-day links and existing lifecycle retained. No new blanket retention|API movie and scraper lifecycle tests. No historical crawl attribution|Approve longer eligibility only with reliable data|
|18|Optional list or breadcrumb graph absent|Deferred hierarchy. lib/seo.ts now connects listed screening work and film IDs|Snapshot validates identifier. No unrendered breadcrumb claims|Approve visible hierarchy before schema expansion|
|19|Urdu main-thread cost|Open. Preserve font and RTL behavior, share hero improvements|RTL and lab checks, no established improvement|Reference device profiling before font changes|
|20|Potential local coverage expansion|Deferred. Existing Sargodha path retained. No new landing pages|Require current show, official directions and sustained demand|Editorial verification before pilot|

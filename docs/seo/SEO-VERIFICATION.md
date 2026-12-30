# Local verification · 2026-12-30

Branch `fix/seo-reliability`, starting revision `5bdfe00`. The working directory contains the earlier audit and the unfinished local implementation. No production release, infrastructure change, scheduled task or Google write is included. The [finding register](SEO-PROGRESS.md), [decisions and rollback plan](SEO-DECISIONS.md), [release gates](SEO-BLOCKERS.md), [monitoring guide](SEO-MONITORING.md) and [compliance matrix](TRANSFORMERS-COMPLIANCE.md) are complementary.

## Test record

|Check|Local result and boundary|
|---|---|
|Web unit|Baseline 224 passed. Resumed branch initially failed five tests. 236 passed after expiry and clock fixes, snapshot and metadata work. Sixteen files|
|API|187 passed, including strict status schema and zero versus missing listed counts. Build, typecheck and lint passed. MongoDB 7.0.14 ran on loopback with an isolated runtime path|
|Scraper|755 unit tests passed initially, three Node bridge skips. Reran all 19 bridge tests with Node available and all passed, covering the three skips. 155 integration and contract tests passed against a disposable local database. No production storage or external scraping|
|Web build|Next 16.4.6 production and image-disabled mock builds ran locally using the existing npm lockfile. Typecheck and lint passed. Installed Chrome and Node 24.14.0. The temporary offline baseline install reported engine and deprecation warnings. No lockfile changes|
|Browser|The unrestricted 216-test run was interrupted under memory pressure. A selected one-worker run passed 70, skipped eight real-origin cases and failed two. Both failures are covered by the later eight-test pass. The intro test now holds the CSS animation and fallback clock while delivering real inputs. Language restoration observes late-inserted hero rows. Final targeted result 8/8 across intro, 390/1440 language position, PKT rollover, localized movie links and both no-script venue pages|
|SEO tools|Eight Node tests passed across public monitoring, legacy mapping and the older offline collector fixtures. No service-account connection was used. Use the existing private desktop reader only|
|Compliance|All 119 confirmed IDs found in the pinned requirements and QUALITY matched the matrix. 6 Pass, 28 Partial, 2 Fail, 9 Unverified and 74 Not applicable. This is not launch clearance|

### What changed on the same mock data

The baseline came from an isolated archive of the original revision. Both builds used the mock API, not an owner database. In the original HTML, 20 of 44 localized movie addresses lacked a clean directory link. In the revised build 0 of 44 were missing. The two CineStar Township language pages originally contained 44 chips each inside a hidden streamed block. The revised HTML contained 44 each outside that block. Both first chips were visible in Chrome with JavaScript disabled. A data attribute in a hidden block would not pass that test.

The sitemap regeneration drill ran each phase with a distinct local API origin to avoid silently reusing the warm fetch cache. Each phase made 23 requests. Complete returned 32 URLs. Two failed city requests and then 23 failures caused regeneration to fail with HTTP 500 while ordinary visitors continued receiving byte-identical prior XML with HTTP 200. A valid empty inventory returned 28 and the recovered feed 32. This demonstrates local ISR only. Cold deployment and production cache behavior remain release gates.

### Five cold mobile runs per route and revision

The focus script used 390 × 844 Chrome, 4× CPU slowdown, 120 ms emulated latency, fixture posters and a 4.5 second observation after DOMContentLoaded. LCP and long-task excess are medians in ms, CLS is the maximum session score. Script bytes use encoded response size. Baseline precedes candidate in each cell.

|Route|LCP|CLS|Long-task excess|Script bytes|
|---|---:|---:|---:|---:|
|/|1372 → 1520|0 → 0.038|250 → 285|178524 → 179040|
|/movies?city=lahore|1420 → 1360|1.431 → 0|294 → 335|185217 → 185916|
|/ur|1396 → 1600|0 → 0.045|315 → 344|178524 → 179040|

No horizontal overflow occurred. The filtered directory improved substantially in this fixture. Both home pages regressed from zero layout shift and had slower median LCP. All three recorded more long-task time. They meet the audit's local 0.1 and 2500 ms thresholds in this sample. Do not infer a field improvement. Production image transfer, actual font timing and weaker-device CPU cost are open. Avoid trading away Urdu legibility, reader controls or accuracy to change a lab number. Recheck these on a dedicated machine with the existing image and JS budgets before release.

## Repeat locally

Use the existing locked dependencies. Run npm test, npm run typecheck, npm run lint in both API and web and npm run build in API. Run pytest for tests/unit, tests/contract and tests/integration in scraper using a disposable database only. The integration fixtures create indexes and drop their own test databases. Use the existing mock web server via Playwright for a production build. Do not enable the real-origin environment option.

    node --test scripts/seo*.test.mjs
    cd web
    npx playwright test -c playwright.local.config.ts --workers=1 --timeout=90000 seo-reading.spec.ts midnight.spec.ts language.spec.ts:85 intro.spec.ts:23
    node scripts/sitemap-isr.mjs

The local configuration uses installed Chrome. Use the standard project Playwright configuration on CI. Run the isolated regeneration drill only against a stopped local mock build. The performance harness requires a running fixture server as described in the monitoring guide. No real-origin testing, remote data changes or scheduling should be inferred from those commands.

## Source manifest

- `api/src/routes/status.ts`
- `api/src/schemas/responses.ts`
- `api/test/p3-endpoints.test.ts`
- `scripts/seo-gsc.mjs`
- `scripts/seo-gsc.test.mjs`
- `scripts/seo-monitor.mjs`
- `scripts/seo-monitor.test.mjs`
- `scripts/seo-redirects.test.mjs`
- `web/e2e/intro.spec.ts`
- `web/e2e/routes.spec.ts`
- `web/e2e/seo-reading.spec.ts`
- `web/playwright.local.config.ts`
- `web/scripts/seo-lab.mjs`
- `web/scripts/sitemap-isr.mjs`
- `web/src/app/[locale]/cinemas/[id]/page.tsx`
- `web/src/app/[locale]/movies/[slug]/page.tsx`
- `web/src/app/[locale]/movies/page.tsx`
- `web/src/app/[locale]/status/page.tsx`
- `web/src/app/sitemap.ts`
- `web/src/components/CinemaProgramme.tsx`
- `web/src/components/CinemaShowtimes.tsx`
- `web/src/components/CityMovies.tsx`
- `web/src/components/Hero.tsx`
- `web/src/components/LanguageScript.tsx`
- `web/src/components/MovieGrid.tsx`
- `web/src/components/MovieShowtimes.tsx`
- `web/src/components/ShowtimeChip.tsx`
- `web/src/components/StaleNote.tsx`
- `web/src/features/movies/filters.ts`
- `web/src/features/time/usePktToday.ts`
- `web/src/features/time/useScheduleClock.ts`
- `web/src/lib/schedule.ts`
- `web/src/lib/seo.ts`
- `web/src/messages/pages.en.ts`
- `web/src/messages/pages.ur.ts`
- `web/test/__snapshots__/seo.test.tsx.snap`
- `web/test/cinema.test.tsx`
- `web/test/info-pages.test.tsx`
- `web/test/movie.test.tsx`
- `web/test/schedule.test.tsx`
- `web/test/seo.test.tsx`

# Local design and release boundaries

1. Keep the existing Express envelopes and cache keys. Recompute active future starts at render time for detail routes and at the next boundary in open tabs. Keep reusable upstream data cached, but not showtimes, days or status on per-request pages (owner, 2026-12-31): Next served expired copies up to 18 hours old to the first visitor, so those requests go to the API's edge cache every time. Watch the function quota for a week after release. Per-request HTML costs more function invocations. Compare Vercel invocations, cold latency and free quota before enabling it broadly. Never present a warm cached response as evidence of a fresh scrape.
2. Use the existing six-hour warning threshold, retain the source timestamp, and distinguish the latest full scrape from seat-only work. A successful empty programme differs from failed or unknown data. A global health response says nothing about completeness. Escalate blocked or drifted adapters using the runbook. No protection bypass, automation expansion or source policy change.
3. A failed required feed aborts sitemap generation. ISR can preserve an existing successful response. The XML is built at `/sitemap-feed` and `/sitemap.xml` is a rewrite to it, because Next 16.4 on Vercel freezes a prerendered `/sitemap.xml` until the next deployment (issue 99055, fixed in 16.5.0). Undo this with that upgrade. A cold deployment with no valid inventory should fail instead of seeding incomplete XML. An explicit successful empty list is valid. Unexpected reductions require investigation. Do not fabricate modification dates. The national film hub links both PKT days so that tomorrow-only inventory has an entry point.
4. Preserve the two language paths, city selection, filter URLs, booking handoff and navigation state. Canonical links describe clean resources. Never blanket-block query URLs or treat thin content as a reason to rewrite every route. The stable slug, merge and purge policy stays with the API and scraper. Retain useful inactive titles, return a genuine missing response after purge and preserve known merge targets.
5. Make claims match available evidence. Keep schedule times visible before hydration. Link the movie entity and screening work using a stable ID. Suppress malformed certificates. Avoid additional rich-result claims without a corresponding visible hierarchy. No new dependencies, crawler-specific output or commercial services.

## Evidence and lifecycle

The public workflow sample includes failed scrape steps, Universal freshness and access issues and Cinepax terms alerts. Neither alerts nor a successful database ping determine whether a particular show was advertised at an earlier time. Run records and adapter response histories are needed to distinguish an empty response from a timeout, rate limit or parser drift. Retain bounded retries, policy checks and reconciliation. Do not expand scraping to compensate. Check the existing source rules and owner permission before changing any operator adapter.

Use startedAt and finishedAt for the attempted run. A successful seat job can advance health.lastSuccessAt independently. The last nonempty full run advances lastScrapedAt, including a partial run where there are listings. The latest visible full job and optional listed count qualify that signal. A successful zero count does not overwrite the timestamp of the previous nonempty schedule. Runs beyond the seven-row window are unknown. The API envelope generation time, newest dataAsOf, HTTP age and next page generation are separate. A six-hour source warning is distinct from booking expiration at the exact start. Disabled venues leave the enabled directory and fail detail lookup. An unavailable lookup is an error, not proof of intentional withdrawal.

|Film state|Discovery and response|
|---|---|
|Confirmed today or tomorrow|Promote clean localized links in the hub and sitemap. Use future starts only|
|Later confirmed date|Preserve the detail route and date selector. Wait for the existing two-day window for sitemap promotion|
|Gap, source failure or completed run with useful information|Keep the address and available facts. Do not fabricate a schedule or delete identity. A failed required inventory read rejects regeneration|
|Inactive shell|Only issue noindex,follow when the record is inactive, lacks artwork and synopsis, and the date lookup successfully returns no current dates. A failure is inconclusive|
|Return|Reuse the slug, remove the shell directive when activity or dates return and restore links for the live window|
|Merge or rename|Use the existing matching and review process. Never infer a permanent redirect from a similar title. A verified alias ledger is needed for historical redirects|
|Permanently absent|Respect a genuine missing lookup. The existing 90-day maintenance purge removes licensed metadata and images but retains identifiers and aliases. No extension of retention|

## Release sequence after approval

Use the existing Git review and Vercel preview path for each batch. Record the previous healthy deployment, candidate SHA, cold and warm responses and active API version. Never merge merely to run an experiment. If a gate fails, stop promotion. Restore the previous compatible preview or production deployment with owner approval and repeat the same probes. This plan needs no data migration.

|Batch|Dependency and risk|Preview gate and expected result|After approved promotion and rollback|
|---|---|---|---|
|1. API status then web health|Full run fields, mixed-version clients|API tests plus stale, failed, partial and empty fixtures show the correct warning|Compare a recent and stale venue with run history. Revert web first, then API if necessary|
|2. Expiration and initial HTML|Mock cold-cache fixtures, function budget|Enabled and disabled JavaScript, expired starts, PKT rollover, no stale event markup|Check four priority pages and two busy venues. Roll back on booking loss, 5xx or budget excursion|
|3. XML and discovery|Successful complete feed and previous XML|Regenerate with one failed city, outage, valid empty state and return. Inspect reciprocal clean links on both days|Compare live XML to the dated baseline and sample anchors. Restore prior build on truncation|
|4. Copy, language, graph and images|Localized review and verified source facts|Run metadata snapshots, CSP, keyboard, RTL and mobile lab. Confirm no extra unsupported schema|Check canonical, alternates, snippet text and field regressions. Revert affected component or messages together|
|5. Monitoring|Owner approves frequency and private retention|Dry run against saved fixtures. No Google mutations|Run manually first. Stop on unexpected load or false positives. Disable any approved scheduler to roll back|
|6. Expansion|Verified supply, stable destinations and measured demand|Owner editorial review, unique current information and route-level tests|Pilot one locality. Remove weak links or revert pilot if quality declines|

Domain restoration is a separate owner decision. See SEO-BLOCKERS.md.

# Understanding failure signals

A health check asks whether a service answers. A freshness check asks when information was last collected. A content check asks whether the answer still looks plausible. A green result for one can coexist with failures in the other two.

## Four clocks to compare

Signal | Logic | What it misses
---|---|---
[Public health script](../../scripts/healthcheck.py) | Newest successful scrape across cinemas older than six hours or no success raises a data alert when evaluable | One healthy cinema can hide the others
[Canary](../../scraper/src/moviespk_scraper/pipeline/canary.py) | Per-cinema stale full threshold 18 h, stale seats constant 6 h, count ratio 0.5 with seven-run history, database usage ratio 70% of 512 MiB | Needs usable history and a running job
[Website threshold](../../web/src/lib/booking.ts) | Six hours defines the stale display threshold | Does not recalculate source data
[Operations report](../../scripts/ops_report.py) | Compares successful workflow gaps with 12 h nominal and 18 h alert targets | Workflow conclusions and individual branch success differ

## Follow an incident

1. [healthcheck.py](../../scripts/healthcheck.py) expects HTML and 200 from home and healthy status and db values from /api/v1/health. It follows no redirects. It probes the first available poster key in today’s Lahore list and reads /status separately. A missing sample or unavailable prerequisite may skip a check. Skipped checks do not resolve an existing issue.
2. Failing checks repeat after a shared 120-second wait. Persistent failures can raise site down, images down or data stale issues. A passing non-skipped check can resolve its alert. Exit 1 signals remaining failure. Without posting credentials the printed outcome can be the only evidence.
3. Inspect dispatch and Actions timestamps. The [clock](../../cron-worker/src/index.ts) logs workflow names and statuses. It can report a rejected request but cannot alert on its own absence. If both schedules stop, health and keepalive may also stop. Look independently for gaps.
4. [Runner](../../scraper/src/moviespk_scraper/runner.py) combines branch results. [Health service](../../scraper/src/moviespk_scraper/services/health.py) records run evidence. [Alerts](../../scraper/src/moviespk_scraper/services/alerts.py) connect failures to issues. An alert is grouped by cinema and type. The same state normally gets a repeat comment only after 24 hours. Robots and terms alerts suppress unchanged reminders. A successful run can close its failed, blocked and drift alerts. The canary also checks permission changes and a representative structure for each adapter. Review alerts even on successful runs. A digest gathers unmatched titles for review.
5. Compare the API request ID and status with the website fallback and any cached answer. [Error middleware](../../api/src/middleware/errorHandler.ts) shapes errors. A connection failure can be retried by a later invocation. A browser fallback cannot repair the database.

## Partial failure

A timed-out source, blocked path, zero results and excessive invalid rows represent different risks. Retries and the per-host circuit breaker bound network work. Reconciliation guards limit damaging changes. Existing data can remain readable until filtered or expired. Check [exact guards](17-data-lifecycle-and-business-rules.md) before interpreting a disappearance. Wrong metadata needs review even if TMDB responded successfully. Missing image storage may leave the text catalogue usable. The [image Worker](15-workers-and-image-delivery.md) distinguishes absent keys from storage exceptions. A cached image can outlive either incident.

The [calendar](16-cron-jobs-and-scheduled-automation.md) gives artifact expiry. The [symptom guide](28-troubleshooting-guide.md) maps signals to next steps.

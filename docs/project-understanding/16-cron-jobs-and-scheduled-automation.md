# When work runs

A scheduler reads the clock. A runner is the machine that actually executes a GitHub Actions job. Each workflow file describes events, jobs and ordered steps. A cron expression selects minute, hour, day of month, month and weekday. An asterisk means every value. Pakistan time here is UTC plus five hours.

## Configured calendar

Every row supports manual workflow_dispatch as well as the two clock paths. These are opportunities to run, with no delivery guarantee. The Worker always uses minute 07 of the selected UTC hour. It does **not** copy the other jobs' minutes.

Workflow | Native cron | Native UTC → PKT | Worker UTC → PKT | Group / timeout
---|---|---|---|---
[Full](../../.github/workflows/scrape-full.yml) | `7 * * * *` | hourly :07 → :07 | same | scrape / 60 min
[Health](../../.github/workflows/healthcheck.yml) | `17 * * * *` | hourly :17 → :17 | hourly :07 → :07 | healthcheck / 8 min
[Canary](../../.github/workflows/scrape-canary.yml) | `23 */4 * * *` | 00,04,08,12,16,20 at :23 → 05,09,13,17,21,01 next day | same hours at :07 | scrape / 20 min
[Export](../../.github/workflows/export.yml) | `41 3 * * 0` | Sun 03:41 → 08:41 | Sun 03:07 → 08:07 | export / 20 min
[Keepalive](../../.github/workflows/keepalive.yml) | `53 5 1 * *` | first day 05:53 → 10:53 | first day 05:07 → 10:07 | keepalive / 5 min

[scheduled → tick](../../cron-worker/src/index.ts) uses scheduledTime, not the eventual start time. dueWorkflows chooses files. Promise.all dispatches them concurrently through GitHub's workflow dispatch API with the configured ref and trigger input cron-worker. Any 2xx counts as accepted. dispatchWithRetry waits two seconds once for a network failure or 5xx. A 4xx including 429 gets no second attempt. Missing token throws immediately. Remaining failures are logged by filename and status and fail the invocation. Accepted siblings can still run.

All five workflows guard the repository identity, use ubuntu-latest, read contents, check out without persisted credentials and use Python 3.12 with the hashed runtime lock and scraper/src on PYTHONPATH. Each group sets cancel-in-progress false. This prevents simultaneous full and canary jobs. It cannot guarantee every pending job runs once. Health and export need no successful scrape prerequisite and may observe a previous or changing dataset. No workflow-level retry loop appears here.

## What a runner does

- **Full** also sets up Node and scripts dependencies. Unless dry it runs node scripts/create_indexes.js before Python. The command is `python -m moviespk_scraper run --job full --config-dir scraper/config`. Optional cinema must be a lowercase hyphen-separated slug. Flags add dry-run or recovery image rebuild. Listing requests, optional seat evidence, matching, TMDB and R2 can change Mongo records and image objects. A failing process fails the step. Debug artifacts last seven days on failure. With seats enabled the workflow tries to save JSON and a private-use HTML dashboard for 14 days even after errors. Rendering and dashboard upload tolerate failure. Check repository artifact visibility separately.
- **Canary** uses the same Python command with job canary. It checks sources, structure, freshness, counts and storage, raises issues and digests and can perform maintenance including the day-one orphan pass. Findings can coexist with a successful check. Execution failure is a different signal. Debug upload is attempted regardless of result for seven days. Seat observations and cleanup have no independent cron file.
- **Health** runs python scripts/healthcheck.py against the public site, API and selected poster base. Manual site_url and image_base overrides affect real checks and can create issues. A failed probe repeats once after 120 seconds. Persistent failure exits 1. Missing URLs exit 2. See [alert interpretation](23-error-handling-and-monitoring.md).
- **Export** runs the Python job export with --export-dir export and scraper/config. Reads movies, movie_aliases and cinemas, writes compressed JSON and manifest to a run-specific artifact retained 60 days. Missing files fail upload. No R2 backup or full database snapshot results.
- **Keepalive** runs python scripts/keepalive.py. scheduled_workflows discovers scheduled YAML, requests enablement and checks state via GitHub. It opens or comments on the monthly maintenance issue. It cannot make the owner's maintenance commit. Failed enablement can exit 1. A disabled keepalive may itself need outside attention.

## Identity and inputs

Full and canary take SCRAPE_ENVIRONMENT or dev. Off main or with test_excalibur they select dev and force dry. Live dry runs can still contact sources. EXCALIBUR_ENABLED or the test input invokes the [composite setup](../../.github/actions/setup-excalibur/action.yml). Export uses the selector without that branch expression. Health and keepalive use repository context without a named deployment environment. All except export request issues write. Keepalive additionally requests actions write.

- scrape-full workflow settings and injected names include SCRAPE_ENVIRONMENT, SCRAPER_USER_AGENT, MONGODB_DB, LOG_LEVEL, MOVIESPK_SEATS_ENABLED, MOVIESPK_SEAT_REPORT, DRY_RUN, EXCALIBUR_ENABLED, MONGODB_URI_SCRAPER, TMDB_API_KEY, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ACCOUNT_ID, R2_BUCKET, GITHUB_TOKEN, CINEMA, REBUILD_IMAGES.
- scrape-canary workflow settings and injected names include SCRAPE_ENVIRONMENT, SCRAPER_USER_AGENT, MONGODB_DB, LOG_LEVEL, MOVIESPK_SEATS_ENABLED, DRY_RUN, EXCALIBUR_ENABLED, MONGODB_URI_SCRAPER, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ACCOUNT_ID, R2_BUCKET, GITHUB_TOKEN.
- healthcheck workflow settings and injected names include SITE_URL, API_URL, IMAGE_BASE, SCRAPE_ENVIRONMENT, GITHUB_TOKEN.
- export workflow settings and injected names include SCRAPE_ENVIRONMENT, MONGODB_DB, LOG_LEVEL, MONGODB_URI_SCRAPER.
- keepalive workflow settings and injected names include GITHUB_TOKEN.

See [input meanings](19-configuration-and-environment-variables.md), [scraper](11-scraper-architecture.md) and [history](29-project-history-and-decisions.md).

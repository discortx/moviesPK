# MoviesPK runbook

Operating procedures and live observations (plan §18). Never paste secrets, URIs or tokens
here.

## What to do when… (index)

Start here. Alerts arrive as GitHub issues titled `[alert] <who>: <type>` (plan §18.1); a
recovered check closes its own issue.

| You see | Go to |
|---|---|
| `[alert] <cinema>: drift`, or `failed` with parse errors in the run log | [Adapter drift](#adapter-drift-plan-183-1) |
| `[alert] <cinema>: blocked` | [Blocked site](#blocked-site-p2-07-plan-23-r3) |
| `[alert] <cinema>: robots` or `terms-changed` | [robots.txt or terms alert](#robotstxt-or-terms-alert-plan-183-3) |
| `[alert] <cinema>: failed` (no parse error), `probe` or `low-results` | [Adapter drift](#adapter-drift-plan-183-1), step 1 (read the run first) |
| `[alert] <cinema>: stale` for several cinemas at once | [Data stale across cinemas](#data-stale-across-cinemas-plan-183-4) |
| `[alert] atlas: storage`, or `/api/v1/health` says `db: down` | [Atlas paused or unavailable](#atlas-paused-or-unavailable-plan-183-5) |
| `[alert] site: down` | [Site down](#site-down-plan-181) |
| `[alert] images: down` | [Images down](#images-down-plan-183-7) |
| `[alert] images: upload`, `upload-cap`, `[alert] r2: storage`, an unexpected Cloudflare charge, or a Cloudflare token leak | [Image delivery emergency](#image-delivery-emergency-plan-184-743) |
| An email from Vercel about a paused feature or quota | [Vercel quota exceeded or paused](#vercel-quota-exceeded-or-paused-plan-184) |
| A cinema asks to be removed | [Removal or contact request](#removal-or-contact-request-plan-184) |
| A secret was pasted, committed or shown somewhere | [Credential leak](#credential-leak-plan-121) |
| A credential is due (planned rotation, expiry) | [Routine credential rotation](#routine-credential-rotation-plan-183-6) |
| Adding a cinema | [`docs/adding-a-cinema.md`](adding-a-cinema.md) |
| A failure drill on a test branch | [Forcing a failure safely](#forcing-a-failure-safely) |
| Adding, removing or updating a scraper Python package (or a Dependabot pip PR) | [Python dependencies](#python-dependencies-audit-f-005) |

**Where things are:** the scraper runs in GitHub Actions (`scrape-full` hourly at about :07
UTC, `scrape-canary` every 4 h, `healthcheck` hourly, `export` Sundays, `keepalive` monthly),
dispatched by the Cloudflare cron Worker `moviespk-cron` (ADR-0010). The repository
variable `SCRAPE_ENVIRONMENT` (`production`) picks the GitHub environment, the database and
the bucket. The site is Vercel `moviespk-web`, the API Vercel `moviespk-api`, posters the
Worker `moviespk-img` with the private bucket `moviespk-prod`. Account facts:
`docs/infrastructure.md`; credentials and where they live: `docs/security.md` §3.

**Dispatching a run by hand:** Actions → the workflow → **Run workflow** → branch `main`.
`scrape-full` takes `cinema` (one id, optional), `dry_run` and `rebuild_images`; leave
`trigger` empty. The `production` environment accepts runs from `main` only.

## Scrape workflows

### `scrape-full` (plan §10.5, P1-13)

- **Schedule:** `7 * * * *` UTC (hourly at :07; twice a day until 2026-11-26, every 3 hours until 2026-11-28). Between 2026-11-26 16:20 and 2026-11-28 10:38 UTC GitHub delivered only 4 of about 13 three-hourly slots (all 4 runs succeeded). GitHub may start scheduled runs
  late or, rarely, skip them when Actions is busy.
- **Manual run:** Actions → scrape-full → Run workflow. Inputs: `cinema` (one cinema id,
  optional) and `dry_run` (fetch and check only; nothing written, no issues posted).
- **Environment:** repository variable `SCRAPE_ENVIRONMENT` = `dev` (default) or
  `production`. It selects the GitHub environment, so the run uses that environment's
  `MONGODB_URI_SCRAPER`, `MONGODB_DB` and `TMDB_API_KEY`.
- **Concurrency:** group `scrape`, shared with `scrape-seats`; runs queue, never overlap.
- **Exit code:** 1 when any cinema is `failed`, `blocked` or `drift` → the run is red and
  GitHub emails the user who last edited the cron line.
- **Alerts:** issues `[alert] <cinema>: <type>`; closed automatically by the next `ok` run. The canary adds its own alert types and a daily digest (below).
- **Debug:** on failure, the `debug-<run id>` artifact holds the cleaned raw payloads
  (7 days).
- **Refresh list pages and the sitemap:** the runs that start at 03, 07, 11, 15, 19 and 23 UTC then
  ask once for `/lahore`, `/karachi`, `/islamabad`, `/ur`, the same three cities in Urdu and
  `/sitemap.xml`, so the site rebuilds them (`scripts/refresh_pages.py`). The 19 UTC run (midnight
  PKT) also asks for the other cities, `/movies` and `/cinemas` in both languages. It never fails
  the run. About 66,000 of Vercel's 200,000 ISR writes a month by estimate; if all writes near 50%,
  cut the Urdu pages from the 4-hourly list first.
- **Sitemap check:** `/sitemap.xml` is a rewrite to `/sitemap-feed`, because Next 16.4 on Vercel
  never rebuilds a page named `sitemap.xml` (`web/src/app/sitemap-feed/route.ts`). More than an
  hour after the last deployment, ask for it twice, about 10 seconds apart, and read the second
  `Age` (seconds). Under 3600 is healthy: the copy is kept for an hour, then the next request
  has it rebuilt. Still over 3600 means it is frozen or its rebuild fails (look at the API
  first); a deployment refreshes it once.

### `scrape-canary` (plan §10.5, P2-03)

- **Schedule:** `23 */4 * * *` UTC (every 4 hours; daily until 2026-11-29, changed because
  GitHub dropped the single daily slot, see P2-09). Manual: Actions → scrape-canary → Run
  workflow (`dry_run` checks everything, writes nothing, posts no issues). Same
  `SCRAPE_ENVIRONMENT`, environment secrets and `scrape` concurrency group as `scrape-full`.
- **Local dry run:** `python -m moviespk_scraper run --job canary --dry-run` (reads the
  database only when `MONGODB_URI_SCRAPER` and `MONGODB_DB` are set).
- **Exit code:** 1 only when a check could not run (database unreachable, a maintenance
  hook crashed). Findings are issues, not red runs.
- **Run record:** one `scrape_runs` document with `job: canary`, `cinemaId: canary`,
  findings in `errors` and the Atlas size in `storageBytes`.
- **Maintenance (P2-10), every run:** TMDB 6-month rule — movies not shown for 90 days
  (`PURGE_AFTER_DAYS` in `core/config.py`; config validation refuses more than 112 with the
  60-day export retention, and never more than 150) lose their three poster objects and
  their TMDB-derived fields (`tmdbId`, title, slug and aliases stay). The bucket's size and
  object count go into `maintenance.r2Bytes`/`r2Objects` of the run record; above 1 GB one
  `[alert] r2: storage` issue (posted once; uploads are never stopped, OD11). On UTC day 1,
  objects under `movies/` that no movie references and that are older than 7 days are
  deleted. Counts: `maintenance` in the run record and the job log. Without R2 settings
  the purge waits (a poster reference is never dropped while its objects cannot be deleted).

| Issue | Meaning | What to do | Closes |
|---|---|---|---|
| `[alert] <cinema>: robots` | robots.txt now disallows an evidence path that was Allowed. The scraper already refuses it. | Re-run `scripts/snapshot_evidence.py` for the cinema. Disallowed → set `enabled: false` (or obtain written permission); otherwise update the `evidence` block. | automatically, once robots allows the paths again |
| `[alert] <cinema>: terms-changed` | The terms page text changed since `checked_at`. Scraping continues. | Read the new terms. Fine → re-run `snapshot_evidence.py` and update `terms_sha256` and `checked_at`. Not fine → `enabled: false`. | automatically, once the hash in `cinemas.yml` matches |
| `[alert] adapter-<id>: probe` | The adapter's known page no longer parses (site redesign or hijacked domain). | As for `drift`: look at the `canary-debug-<run>` artifact, fix the adapter and its fixtures. | on the next clean probe |
| `[alert] <cinema>: low-results` | The latest `ok` full run found under 50% of the median of the 7 `ok` runs before it (needs 8 runs). | Compare with the cinema's website; an off-season dip is fine, a half-parsed page is drift. | when the count recovers |
| `[alert] <cinema>: stale` / `stale-seats` | No successful `full` run in 18 h (`seats`: 6 h). | Check the `scrape-full` runs: missed schedules, failures, blocked. | after the next success |
| `[alert] atlas: storage` | Data + indexes above 70% of 512 MB. | Check `showtimes` TTL and `scrape_runs` TTL indexes; see `docs/capacity.md`. | below 70% |
| `[digest] unmatched titles <date>` | Provisional and unmatched titles created in the last 24 h. | [Alias review](#alias-review-weekly-p2-04). | after 7 days |

robots and terms alerts are posted once per change and never repeated: an open one means
an unreviewed change. A robots.txt change that alters no verdict is only logged.

### `keepalive` and `export` (plan §10.5, P2-05, P2-06)

- **keepalive:** `53 5 1 * *` UTC (the 1st of each month) or Actions → keepalive → Run
  workflow. Re-enables every scheduled workflow (`scrape-full`, `scrape-canary`, `export`, `healthcheck`,
  `keepalive`) and opens `[maintenance] YYYY-MM` for the owner, with the monthly checklist
  (plan §18.2) and a table of the enable results. A second run in the same month comments
  on that issue. Red only when a workflow could not be enabled.
- **Monthly:** work through the issue, make the **human maintenance commit** (a merged
  Dependabot PR, a fixture refresh, or a line in the maintenance log below), close the
  issue. Never automate the commit.
- **export:** see [Restore from export](#restore-from-export-p2-05-plan-173-19).

### `moviespk-cron`: the clock (ADR-0010)

GitHub delivered only about 15% of scheduled slots (P2-09), so a Cloudflare Worker with
one Cron Trigger (`7 * * * *` UTC, Workers Free) starts the workflows through the GitHub
API: `scrape-full` and `healthcheck` hourly, `scrape-canary` every 4 hours, `export` on
Sundays (03 UTC), `keepalive` on the 1st (05 UTC). Those runs are named
`<workflow> (cron-worker)`. GitHub's own schedules stay as a backup.

**One-time setup (owner):**
1. GitHub → Settings (your account) → Developer settings → Personal access tokens →
   Fine-grained tokens → Generate new token. Name `moviespk-cron`; expiration up to 1 year
   (note the date); Resource owner `discortx`; Repository access: **Only select
   repositories** → `moviesPK`; Repository permissions: **Actions: Read and write**
   (Metadata: Read is added automatically). Nothing else. Copy the token.
2. Merge the PR, then approve `deploy-cron-worker` (environment `images-approval`).
3. Cloudflare → Workers & Pages → `moviespk-cron` → Settings → Variables and Secrets →
   Add → type **Secret**, name `GITHUB_DISPATCH_TOKEN`, value: the token → Deploy.
   Deploys keep it; it is never stored in GitHub.
4. Within the hour, Actions shows `scrape-full (cron-worker)` and `healthcheck
   (cron-worker)` at about :07. The Worker's Logs/metrics in Cloudflare show each tick.

**Token expiry or revocation:** ticks fail (Cloudflare shows failed invocations; a 401 or
403 is not retried, a 5xx or network error is tried once more after 2 s). The healthcheck's
`[alert] data: stale` follows once no cinema has scraped for 6 hours, from the next
healthcheck run GitHub's own schedule delivers. Make a new token as in step 1 and replace the
secret (step 3). **The current token expires 2027-12-01: keep a calendar reminder a week
before.**

**Pause the Worker:** remove its Cron Trigger in Cloudflare (Settings → Triggers) or
delete the secret; GitHub's schedules carry on.

### `healthcheck` (plan §10.5, §18.1, P2-08)

- **Schedule:** `17 * * * *` UTC (hourly) or Actions → healthcheck → Run workflow.
- **Checks:** the site home page and `/api/v1/health` (database `ok`) → issue
  `[alert] site: down`; one current poster (the first `poster.key` in today's Lahore list,
  `<image base>/img/<key>-w342.webp`, expects `200 image/webp`) → `[alert] images: down`.
  No poster in today's list → skipped. Error 1027 is named in the issue: the Workers Free
  daily limit (100,000 requests), which resets 00:00 UTC; nothing is billed.
- **Data freshness (audit F-004):** `/api/v1/status`; when no cinema has a successful scrape
  in the last 6 hours → `[alert] data: stale`. Scrapes run hourly, so this means scraping
  has stopped as a whole. One blocked cinema does not trip it (the canary's per-cinema
  `stale`, 18 h, covers that). First checks, in order:
  1. Actions: are `scrape-full (cron-worker)` runs still starting at about :07? If not, the
     clock is down: see [`moviespk-cron`](#moviespk-cron-the-clock-adr-0010), "Token expiry
     or revocation".
  2. If they start but fail: open the latest run and its `[alert]` issues.
  This check does not depend on the cron Worker: any healthcheck run raises it, including one
  from GitHub's own `17 * * * *` schedule (which delivers only some slots, so the issue can
  come some hours late when the Worker itself is down).
- **Two failures:** a failing check is retried after 2 minutes in the same run; only a
  second failure alerts (and makes the run red). A passing check closes its issue.
- **Image base** follows `SCRAPE_ENVIRONMENT`: `moviespk-img-dev` while the API reads the
  dev database, `moviespk-img` after the switch to production.
- **Test dispatch:** `site_url` = `https://cinema.wadi.pk/nonexistent` or
  `image_base` = `https://moviespk-img-dev.moviespk.workers.dev/nonexistent` opens the
  matching issue; a normal dispatch afterwards closes it.
- **Verified 2026-11-28:** run #1 with both overrides opened #77 (`site: down`, home page
  308) and #78 (`images: down`, poster 404); run #2 closed both.

### Switching from dev to production

1. Two clean dev runs recorded below (one manual, one scheduled).
   Then create the indexes in the production database (idempotent; the scraper does not
   create them, and `/search` and `/cinemas/nearby` need the text and 2dsphere indexes):
   `MONGODB_URI_SCRAPER=<scraper URI> MONGODB_DB=moviespk node scripts/create_indexes.js`
   (owner, locally; the URI stays out of chat and files).
2. Settings → Secrets and variables → Actions → Variables → `SCRAPE_ENVIRONMENT` = `production`.
3. Dispatch one manual run.
4. Vercel → `moviespk-api` → Environment Variables → `MONGODB_DB` = `moviespk` (it is
   `moviespk_dev` while the scraper writes to dev), then **Redeploy**. The API reads
   whichever database this names: with the wrong one, every list is empty (seen on
   2026-11-26). A redeploy also discards edge-cached responses of the old deployment.
5. Vercel → `moviespk-web` → Environment Variables → `NEXT_PUBLIC_IMAGE_BASE` =
   `https://moviespk-img.moviespk.workers.dev/img` (it is the dev Worker,
   `https://moviespk-img-dev.moviespk.workers.dev/img`, while the data is dev: posters live
   in the same environment's bucket), then **Redeploy** (`NEXT_PUBLIC_*` values are fixed
   at build time). The `healthcheck` image base follows `SCRAPE_ENVIRONMENT` by itself.
   Also set `NEXT_PUBLIC_SITE_URL` = `https://cinema.wadi.pk` (OD12; if `wadi.pk` DNS
   lapses, see [Site down](#site-down-plan-181)) for Production; without it the sitemap and robots fell back to localhost until
   P4-01 (the code now falls back to Vercel's production domain).
6. Check `/api/v1/cinemas` and `/api/v1/movies?city=lahore` on the site, and that a
   poster loads.

## Python dependencies (audit F-005)

The jobs that hold production credentials (`scrape-full`, `scrape-canary`, `export`,
`healthcheck`, `keepalive`) install only `scraper/requirements.lock`: exact versions with
hashes, `pip install --require-hashes --no-deps`. They run the scraper from `scraper/src`
(`PYTHONPATH`), so nothing is built or downloaded outside the lock. CI tests with the same
versions, plus the dev tools from `pyproject.toml`.

To add, remove or update a package:

1. Change `dependencies` in `scraper/pyproject.toml` (ranges, as now).
2. Regenerate the lock, from the repository root, with [uv](https://docs.astral.sh/uv/)
   (`pip install uv` in any environment, not the scraper's):

   ```
   uv pip compile scraper/pyproject.toml --python-version 3.12 --python-platform x86_64-manylinux_2_28 --generate-hashes --no-header --annotation-style line -o scraper/requirements.lock
   ```

   Then put back the five-line comment at the top of the file (it is in git history).
   To update everything, add `--upgrade`; one package, `--upgrade-package <name>`.
3. Commit both files. `scraper/tests/unit/test_lock.py` fails while they disagree: a
   package in `pyproject.toml` that the lock lacks, a pin outside its range, or a pin
   without a hash.

Dependabot (pip, `/scraper`) may open PRs that change either file. If `test_lock.py`
fails on one, regenerate the lock on that branch (step 2) before merging.

## Credential leak (plan §12.1)

A secret appeared somewhere it should not (a commit, an issue, a log, a chat or a
screenshot):

1. **Rotate first**, before any cleanup: create a new credential, store it where the old
   one lived (GitHub environment secret, Vercel env var + redeploy, or Worker secret), check
   one run or request works, then **revoke the old one**. Where each lives: `docs/security.md` §3.
2. Then clean up: delete the message or comment; for a commit, the credential is already
   revoked, so history rewriting is optional (GitHub push protection should have blocked it).
3. Record it in a GitHub issue titled `[security] <credential name> rotated`: what leaked
   (name only), where, when, and when it was revoked. **Never paste the value.**
4. Add a row to the rotation log in `docs/security.md`.

## Adapter drift (plan §18.3-1)

The cinema's site changed shape: `[alert] <cinema>: drift` (the schema check failed), or
`failed` with parse errors. The cinema's previous showtimes stay up (the reconcile guards
stop a bad run from wiping them).

1. **Read the run.** The issue links the run. Open it → job log: the summary line per
   cinema says `drift`, `failed` or `blocked` and why. A `blocked` or robots reason → use
   those sections instead. A one-off network error that the next run clears needs nothing.
2. **Get the payload.** Run page → **Artifacts** → `debug-<run id>`
   (`canary-debug-<run id>` for the canary). It holds what the site returned when parsing
   failed (cookies and tokens stripped, at most 2 MB per cinema, kept 7 days).
3. **Capture a fresh fixture** on a branch:
   ```powershell
   $env:SCRAPER_USER_AGENT = "MoviesPKBot/1.0 (+https://github.com/discortx/moviesPK; <contact email>)"
   scraper\.venv\Scripts\python scripts\capture_fixture.py --cinema <cinema-id>
   ```
   It writes `scraper/tests/fixtures/<cinema-id>/<YYYY-MM-DD>/` (robots enforced, cookies
   and tokens removed). Review the diff. Details: `scraper/tests/fixtures/README.md`.
4. **Fix the adapter** in `scraper/src/moviespk_scraper/adapters/<adapter>.py` against the
   new fixture. Replay offline until it parses:
   ```powershell
   cd scraper
   .venv\Scripts\python -m moviespk_scraper run --job full --cinema <cinema-id> --dry-run --offline tests\fixtures\<cinema-id>\<date>
   ```
5. **Tests:** point the adapter test at the new fixture, refresh its snapshot
   (`UPDATE_SNAPSHOTS=1 pytest tests/unit/test_adapter_<adapter>.py`, review the diff),
   keep a drift test (an old or broken payload must raise drift, not parse into garbage)
   and the PKT/after-midnight case. Run the whole suite with Mongo up (`npm run mongo:dev`
   in `api/`): `pytest`.
6. **PR → merge.** Then Actions → `scrape-full` → Run workflow, `cinema: <cinema-id>`. The
   alert closes itself on the first `ok` run.

## robots.txt or terms alert (plan §18.3-3)

The canary re-reads each cinema's robots.txt and terms every 4 h and compares them with the
`evidence` hashes in `scraper/config/cinemas.yml`.

- **`[alert] <cinema>: robots`** (a path we use is now Disallowed, or robots.txt changed):
  1. The scraper already refuses a disallowed path; nothing is fetched against robots.
  2. Re-run the evidence script and read the verdicts:
     ```powershell
     scraper\.venv\Scripts\python scripts\snapshot_evidence.py --cinema <cinema-id> --terms-url <terms URL> --paths <path> [<path> ...]
     ```
  3. A used path is Disallowed → set `enabled: false` with a dated comment, unless another
     path that robots allows gives the same data (then change the adapter, new evidence).
     Record the decision in `docs/cinema-investigation/<chain>.md` and the README Scope
     column. Never route around a refusal (D17).
  4. Still allowed (only the file changed) → paste the new `evidence` snippet the script
     prints into `cinemas.yml`; PR; merge. The alert closes on the next canary.
- **`[alert] <cinema>: terms-changed`:**
  1. Open the terms page and read what changed (scraping, automated access, data use).
  2. Acceptable → refresh the evidence with the same script; PR; merge.
  3. Not acceptable → `enabled: false` with the reason, record it as above, and consider
     [Removal](#removal-or-contact-request-plan-184) if the terms forbid keeping the data.

## Data stale across cinemas (plan §18.3-4)

`[alert] <cinema>: stale` (no successful full run for 18 h) for **several** cinemas at once
means the clock, not the sites. One cinema only → [Adapter drift](#adapter-drift-plan-183-1),
step 1.

0. **Live state:** `https://moviespk-api.vercel.app/api/v1/status` (per cinema, current). The
   site's `/status` page shows an answer up to ~5 minutes old and can lag behind (P4-05).
1. **Are runs happening?** Actions → `scrape-full`: runs named `scrape-full (cron-worker)`
   should appear every hour at about :07 UTC.
   - **No runs at all:** Actions → `scrape-full` → if GitHub shows "This scheduled workflow
     is disabled", click **Enable workflow** (GitHub disables schedules in quiet repos; the
     monthly `keepalive` normally prevents it).
   - **No `(cron-worker)` runs:** Cloudflare → Workers & Pages → `moviespk-cron` → Metrics
     or Logs. Failed invocations usually mean the GitHub token expired or was revoked
     (current one expires **2027-12-01**): make a new one and replace the secret, see
     [`moviespk-cron`](#moviespk-cron-the-clock-adr-0010) "Token expiry".
   - **Runs exist but fail for every cinema:** open one; a database error → [Atlas
     paused](#atlas-paused-or-unavailable-plan-183-5); a GitHub environment error
     ("branch not allowed") → the run was not on `main`.
2. **Catch up now:** Run workflow on `scrape-full` (no inputs). Alerts close on success.

## Atlas paused or unavailable (plan §18.3-5)

Signs: `/api/v1/health` shows `"db":"down"`, every cinema's run fails with a MongoDB error,
or Atlas emails that the cluster is paused.

1. **Atlas → Clusters.** A paused cluster shows **Resume**: click it and wait until it is
   green. A free cluster that sees no connections for a long time can be paused; the hourly
   scrape and the monthly `keepalive` prevent that.
2. Check Atlas **status** (status.mongodb.com) if the cluster is not paused but unreachable;
   then wait: the site keeps serving cached pages and the API serves stale data for up to a
   day on errors (`stale-if-error`).
3. When green: `https://moviespk-api.vercel.app/api/v1/health` → `db: ok`; dispatch
   `scrape-full`.
4. **`[alert] atlas: storage`** (over the storage threshold): Atlas → Data Explorer, see
   which database grows. MoviesPK's own data is well under 1 MB (2026-12-02); the
   `sample_mflix` sample database (141 MB) is not used and can be dropped.

## Routine credential rotation (plan §18.3-6)

For a leak, use [Credential leak](#credential-leak-plan-121) first. Each credential: create
the new one → store it where the old one lives → test → revoke the old one → add a row to
`docs/security.md` §3 (names and dates only).

| Credential | Create | Store | Test |
|---|---|---|---|
| Atlas scraper password | Atlas → Database Access → user → Edit Password → Autogenerate → Update User (the old one stops at once: do it between :15 and :55) | GitHub `production` **and** `dev`: `MONGODB_URI_SCRAPER` | Run `scrape-full` → green |
| Atlas API password | same, the API user | Vercel `moviespk-api` → `MONGODB_URI_API` → **Redeploy** | `/api/v1/health` → `db: ok`; then `scripts/check_db_access.py` (read-only OK) |
| TMDB key | themoviedb.org → Settings → API → Regenerate (the old key stops at once) | GitHub `production` **and** `dev`: `TMDB_API_KEY` | a `scrape-full` in **each** environment whose log has `tmdb.request … 200`, not `401` (a green run alone does not prove it: P4-05 found `dev` still on the revoked key) |
| R2 scraper token (prod / dev) | Cloudflare → R2 → Manage API tokens → Create: Object Read & Write, **only** `moviespk-prod` (or `moviespk-dev`) | GitHub `production` (or `dev`): `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | `scrape-full` with `rebuild_images: true` for one cinema; the log has `images.stored`, no `images.failed` (a green run alone does not prove it) |
| Cloudflare deploy token | My Profile → API Tokens → Custom: Account → Workers Scripts → Edit, this account, no zones | GitHub `production`: `CF_WORKERS_DEPLOY_TOKEN` | Run `deploy-cron-worker` (approve it) → green |
| GitHub dispatch token (cron Worker) | GitHub → Settings → Developer settings → Fine-grained tokens: only `moviesPK`, **Actions: Read and write**, 1 year | Cloudflare → `moviespk-cron` → Settings → Variables and Secrets → `GITHUB_DISPATCH_TOKEN` → Deploy | next :07 shows `scrape-full (cron-worker)` |

## Site down (plan §18.1)

`[alert] site: down`: the health check could not load the site or the API twice, 120 s
apart. The summary names which and the status.

1. Open `https://cinema.wadi.pk/` and `https://moviespk-api.vercel.app/api/v1/health`.
   - If only `cinema.wadi.pk` fails (a DNS or certificate error) and the `*.vercel.app`
     deployment URL in Vercel → `moviespk-web` → Deployments works, the domain is at fault.
     Check Vercel → `moviespk-web` → Settings → Domains (the domain must show as valid),
     the `cinema` CNAME at `wadi.pk`'s DNS host (the owner's personal Cloudflare account, not the
     project's; the record must stay DNS-only), and that `wadi.pk` has not expired.
     ADR-0011 has the setup. If `wadi.pk` will be down for long: Vercel → `moviespk-web` →
     Settings → Domains → add a `*.vercel.app` name (the old `moviespk-web.vercel.app` was
     removed on 2026-12-13), set `NEXT_PUBLIC_SITE_URL` to it, and redeploy.
2. API `db: down` → [Atlas](#atlas-paused-or-unavailable-plan-183-5). A Vercel error page →
   Vercel → the project → Deployments: is the newest Production deployment **Ready**? A
   failed build → open its log; roll back: Deployments → the previous deployment marked
   **Production** (not a Preview row) → **⋯ → Instant Rollback**; then fix on a branch. While
   rolled back, Vercel does **not** make new merges live: after the fix, **Undo Rollback**
   (or ⋯ → Promote on the newest deployment). Rollback causes no downtime (P4-05). An email about a paused account → [Vercel
   quota](#vercel-quota-exceeded-or-paused-plan-184). Vercel's own incident → vercel-status.com, wait.
3. The issue closes itself on the next passing check (hourly; or Run workflow on
   `healthcheck`).

## Images down (plan §18.3-7)

`[alert] images: down`: one production poster failed twice, 120 s apart. The site keeps
working with placeholders. The summary says why:

- **"Workers Free daily limit reached (error 1027), resets 00:00 UTC"**: the
  Worker used its 100,000 requests for the day. Images come back at 00:00 UTC (05:00 PKT)
  by themselves. Meanwhile: Cloudflare → `moviespk-img` → Metrics: a sudden spike from one
  place or path pattern suggests hotlinking or a bot (R25). Organic growth → lower the
  per-page poster budget (plan §11.3.4) before the next peak.
- **`404`:** the poster key is not in the bucket the site uses. Right after a switch
  between dev and production this is expected for one cycle (the 2026-12-01 switch-over
  raised it once). Otherwise check `NEXT_PUBLIC_IMAGE_BASE` in Vercel `moviespk-web` and
  `SCRAPE_ENVIRONMENT`: both must point at the same environment.
- **`5xx` or "request failed":** Cloudflare status (cloudflarestatus.com) for R2 and
  Workers, and Cloudflare → Billing (a billing problem can stop R2, R2-11).
- **Prolonged** (more than a day, or no cause found): turn images off with the kill switch:
  Vercel `moviespk-web` → `NEXT_PUBLIC_IMAGES_ENABLED` = `false` → Redeploy (untick "Use
  existing Build Cache"). Placeholders, zero image requests; undo by deleting the variable
  and redeploying.

## Image delivery emergency (plan §18.4, §7.4.3)

Unexpected R2 charges or usage, an R2 or Cloudflare token leak, abuse of the Worker, or a
Workers Caching or `workers.dev` policy change. In this order; record each step in an issue
labelled `incident`.

1. **Images off on the site:** Vercel `moviespk-web` → `NEXT_PUBLIC_IMAGES_ENABLED` =
   `false` → Redeploy (no build cache). The site keeps working with placeholders and makes
   zero image requests.
2. **Stop the Worker:** set `"workers_dev": false` at the top level of
   `images-worker/wrangler.jsonc` (and in `env.dev` if dev is affected), merge, and approve
   the `deploy-images-worker` run. Quick but temporary: Cloudflare → Workers & Pages →
   `moviespk-img` → Settings → Domains & Routes → disable `workers.dev` (a later deploy
   re-enables it unless the config is committed). In the current dashboard the toggle is on
   the Worker's **Domains** tab (P4-05). Optionally remove the `IMAGES` binding.
3. **Cut write access:** Cloudflare → R2 → Manage API tokens → delete the scraper tokens
   (prod and dev); My Profile → API Tokens → delete the deploy token. In GitHub
   environments `production` and `dev`, delete `R2_ACCESS_KEY_ID` and
   `R2_SECRET_ACCESS_KEY`: the scraper then logs "posters skipped" and keeps running.
4. **Check the money:** Cloudflare → Billing → Billable usage (R2 Class A, Class B,
   storage) and Invoices. If storage must go: R2 → the bucket → delete objects or the bucket
   (deletion is free).
5. **Record** it in the `incident` issue: cause, times, what was turned off, cost if any.
6. **Recover:** new bucket-scoped R2 tokens into the GitHub environments; a new deploy
   token; `"workers_dev": true` and deploy; delete `NEXT_PUBLIC_IMAGES_ENABLED` (or set
   `true`) and **redeploy** the site: `NEXT_PUBLIC_*` values are fixed at build time, so an
   existing deployment keeps placeholders until a new one is built. If objects were deleted, Run workflow `scrape-full` with
   `rebuild_images: true` (re-uploads every poster). If the cause was a Cloudflare policy
   change, write an ADR before turning images back on (plan §11.3.7).

## Vercel quota exceeded or paused (plan §18.4)

Vercel Hobby never bills: when a limit is exceeded, Vercel pauses the feature or the whole
account, usually until the next cycle.

1. **Read the email** (and the project's Usage page): which feature, which project, until
   when.
2. **Reduce use:**
   - Abuse? Vercel → the project → Firewall → Traffic; see [Traffic
     flood](#traffic-flood-plan-184-r7-p3-03) (Attack Mode is free).
   - Longer caches: API edge TTLs in `api/src/policies.ts` (`SHOWTIMES`, `LIST`, …:
     `cdnTtl`, `swr`); page ISR in the pages' `revalidate` exports (`web/src/app/**/page.tsx`,
     `SHOWTIMES_REVALIDATE` in `web/src/components/CityView.tsx`). Movie, cinema and status
     pages ask the API on every visit (`FRESH` in `web/src/lib/api.ts`). Merge → deploys.
   - Fewer health checks: in `cron-worker/src/index.ts`, `dueWorkflows` dispatches
     `healthcheck.yml` every hour; change it to every 3 hours (`hour % 3 === 0`), merge,
     approve `deploy-cron-worker`.
3. **Account paused:** the site is down until Vercel restores it. **No paid upgrade (Z3).**
   Put a short note at the top of `README.md` ("The site is paused until <date>: Vercel
   free-plan limit").
4. Before relying on it again, review the cache-key design (plan §11.2) for the cause, and
   record the event in `docs/capacity.md`.

## Removal or contact request (plan §18.4)

A cinema asks for its data to be removed or for scraping to stop.

1. In `scraper/config/cinemas.yml`, set `enabled: false` with a comment
   (`# removed on request YYYY-MM-DD`). PR (or a direct commit by the owner) → merge.
2. After the merge, purge its data, previewing first
   ([Purge one cinema's data](#purge-one-cinemas-data-p2-07a-plan-125-173-184)):
   ```powershell
   scraper\.venv\Scripts\python scripts\purge_cinema.py --cinema <cinema-id> --all --dry-run
   scraper\.venv\Scripts\python scripts\purge_cinema.py --cinema <cinema-id> --all
   ```
   (`MONGODB_URI_SCRAPER` and `MONGODB_DB=moviespk` set in that window only, as in P4-01:
   `$env:MONGODB_URI_SCRAPER = Read-Host "scraper URI"`.)
3. Merge, then **Run workflow `scrape-full` on `main`** and check the run is on the merge
   commit: the database only learns `enabled: false` from a run. Then check the live site.
   Measured (P4-05): lists, search, near-me and the cinema's showtimes are gone in under
   1 minute. The city page's "Today at N cinemas" and the cinema's own page can take **up to
   about an hour** (the API edge-caches the cinema list for 1 hour, per Vercel region; the
   page is checked against that list since #126). The API answers 404 for the cinema at once:
   `https://moviespk-api.vercel.app/api/v1/cinemas/<id>`. Reply to the requester only after
   the cinema's page shows the 404 page.
4. Reply from the project email (kalime5891@gmail.com): what was removed and when.
5. Record it in a GitHub issue labelled `removal` (cinema, request date, what was done,
   reply date) and close it. Update `docs/cinema-investigation/README.md` (Scope: Dropped,
   removal request).

## Alias review (weekly, P2-04)

Titles the matcher could not settle: TMDB suggestions with a score of 70-89 (`pending`)
and `unmatched` movies that still have upcoming shows. The daily `[digest]` issue lists the
new ones; review weekly, or sooner when a digest names a film that is clearly mis-shown.

1. With the environment's database URI and a TMDB key in the shell (never in a file):
   `python scripts/review_aliases.py` from the repository root, with the scraper's virtual
   environment active (`--list` only lists). It reads
   `MONGODB_URI_SCRAPER`, `MONGODB_DB` and `TMDB_API_KEY`, and writes nothing but
   `scraper/config/aliases.yml`.
2. For each title: type the number of the right TMDB candidate, `t <id>` for a TMDB id you
   looked up, `l <localKey>` to join it to a movie already on the site (the slug in its
   URL; e.g. the same film listed with and without a year), `s` to skip, `q` to stop.
   Without `TMDB_API_KEY` there are no candidates; `t` and `l` still work.
3. The tool validates the file (as every run does) and leaves it untouched on any problem.
   Check `git diff scraper/config/aliases.yml`, then open a PR.
4. After merge the next `full` run uses the alias: the movie gains its TMDB data and the
   existing showtimes move to the new ids (no duplicates; `relinked` in the `upsert.done`
   log line). Posters follow in the same run.

One alias without the database: `python scripts/review_aliases.py --add "<alias>"
--tmdb-id <id> --note "<why>"` (or `--local-key`, optional `--cinema-id`). The alias is the
normalized title as the digest shows it: lowercase, punctuation as spaces.

A wrong alias: point the entry at the right film (or local movie) and merge; the next run
re-links again. Deleting the entry does not undo a TMDB match (a matched movie is never
downgraded), so correct it rather than delete it. An alias never moves showtimes away from
a `matched` movie.

## Restore from export (P2-05, plan §17.3, §19)

The `export` workflow (Sundays 03:41 UTC, or Actions → export → Run workflow) keeps
`movies`, `movie_aliases` and `cinemas` as an artifact `export-<db>-<run id>` for 60 days:
three `*.json.gz` files and `manifest.json` (counts, checksums, schema version). Showtimes
are not exported: one `full` run brings them back. Everything human-curated is in git
anyway (cinemas, coordinates, aliases); the export saves the TMDB matches, slugs and
`movie_aliases` history, so URLs stay the same after a restore.

1. Actions → export → the latest green run → download the artifact and unzip it into a
   new, empty directory (e.g. `restore/`).
2. With the target cluster's URI in the shell only (`MONGODB_URI_SCRAPER`) and the
   scraper's virtual environment active, from the repository root:

   ```
   python scripts/restore_export.py --input restore --target-db moviespk_restore_test
   ```

   For the production database after a loss (§17.3) the same command with
   `--target-db moviespk --force`; without `--force` it is refused.
3. The script first validates the whole export (manifest and schema version, all three
   files, gzip, JSON, checksums, counts). Any problem: exit 1, a message, and nothing
   written. Then it replaces the three collections, prints the counts and runs
   `scripts/create_indexes.js` (or prints that command when Node.js is missing). It never
   prints the connection string.
4. Dispatch `scrape-full` against the restored database (showtimes), then check
   `/api/v1/movies?city=lahore`.

Drill log (repeat quarterly and in P4-05):

| Date (UTC) | Export run | Target | Counts (movies / aliases / cinemas) | Result |
|---|---|---|---|---|
| 2026-11-28 15:00 | dev export of 14:57 (artifact) | local MongoDB 7, `moviespk_restore_test` | 28 / 24 / 5 (= manifest) | OK. Validated, restored, indexes created; `--target-db moviespk` without `--force` refused. One live `full` run into it (no TMDB key): 5 cinemas `ok`, 155 showtimes, still 28 movies (no duplicates; 54 of 60 listings matched through the restored aliases alone), no orphan showtimes. Local API on it: `/health` ok, 5 cinemas, Lahore 14 / Karachi 5 / Islamabad 2 films today; `sanjog-2026` same slug and poster as before. |

## Blocked site (P2-07, plan §2.3, R3)

A `[alert] <cinema>: blocked` issue means robots.txt refuses a path we need, robots.txt is
unreachable, or the site answers 403/429 repeatedly. **Never** a proxy, VPS, IP rotation or
browser spoofing, and a robots refusal is never routed around (D17).

0. **Unreachable, not refused** (`RobotsUnavailableError`, or "Unreachable N runs in a
   row", state `...:unreachable`): robots.txt timed out or returned 5xx, so nothing was
   fetched. The site did not refuse us. Do **not** drop the cinema for this alone: its last
   good showtimes stay up, and outages of hours or days are common (Universal timed out in
   about half of the runs in Dec 2026). Check the site in a browser. If it is down for
   everyone, wait. If it works in a browser but keeps failing from Actions for weeks, raise
   it with the owner before changing anything.
1. Read the alert: a robots refusal → re-run `scripts/snapshot_evidence.py`; if the path is
   now Disallowed, go straight to step 4.
2. Polite changes, one PR: a larger `min_delay_ms` in `cinemas.yml`; another endpoint that
   robots allows (with new evidence); fewer requests per run.
3. Watch the next runs. After 3 blocked runs in a row the alert gains a comment ending in
   "Blocked 3 runs in a row" (state `...:drop`); for an unreachable robots.txt it says
   "Unreachable 3 runs in a row" instead (state `...:unreachable`, step 0).
4. Still blocked after 3 runs: drop it. `enabled: false` in `cinemas.yml` with a comment
   giving the reason and date; record it in the cinema's investigation document and in
   `docs/cinema-investigation/README.md` (Scope column: Dropped); merge. Its showtimes
   stop being refreshed and are cancelled or expire within 7 days; to remove them at once,
   purge (below).

## Purge one cinema's data (P2-07a, plan §12.5, §17.3, §18.4)

```
python scripts/purge_cinema.py --cinema <id> (--showtimes | --all) [--dry-run] [--yes]
```

From the repository root, the scraper's virtual environment active, `MONGODB_URI_SCRAPER`
and `MONGODB_DB` in the shell only (never printed).

- `--showtimes`: only the cinema's showtimes. Rollback of bad data (§17.3):
  `git revert`, then `python scripts/purge_cinema.py --cinema <id> --showtimes`, then
  dispatch `scrape-full` with `cinema: <id>`.
- `--all`: also the cinema document, its `scrape_runs` and its cinema-specific `auto` and
  `pending` aliases. Removal request (§18.4): first merge `enabled: false`, then
  `python scripts/purge_cinema.py --cinema <id> --all`. Refused while `cinemas.yml` still
  says `enabled: true`.
- Never touched: `movies`, `manual` aliases, R2 objects, other cinemas.
- Every run prints the counts it would delete; `--dry-run` stops there. Otherwise re-type
  the cinema id (or pass `--yes`); anything else aborts with nothing deleted. **Run the
  command on its own**: if several lines are pasted at once, the next line is read as the
  answer and the purge aborts (P4-05).
- Before `git revert`, make sure `git status` is clean, and commit only the files you mean to
  (never `git commit -a` with other work in progress).
- After a purge and re-scrape, the count is usually **lower** than before: a re-scrape
  restores the cinema's current programme, not past shows kept until their 7-day expiry
  (which the site never shows).
- A re-run on **dev** can be local, with no change to `SCRAPE_ENVIRONMENT`: in the same window
  (`MONGODB_DB=moviespk_dev`), set `SCRAPER_USER_AGENT`, then
  `scraper.venvScriptspython -m moviespk_scraper run --job full --cinema <id> --config-dir scraperconfig`. Exit codes:
  0 done, 1 aborted, 2 invalid or refused. Record the run in the related issue.

## Traffic flood (plan §18.4, R7; P3-03)

Signs: Vercel usage email, a sudden function-invocation or request spike in the project's
Usage or Observability page, many 429s in Firewall → Traffic, `[alert] site: down`.

1. **Look first:** Vercel → project → **Firewall** → Traffic (last 10 minutes and 24
   hours): which paths, which IPs or JA4 fingerprints, how many requests the
   `api-rate-limit` rule already answers with 429.
2. **One source or a few:** add a custom rule (Hobby: 3 in all) with action **Deny** on that
   IP or JA4 digest. Save; it takes effect within seconds and can be rolled back from
   Firewall → View Audit Log.
3. **Many sources (distributed):** **Attack Mode**. Vercel → `moviespk-web` → **Firewall**
   → the **⋯** menu at the top right of the overview → **Enable Attack Mode** → **Enable
   for 1 Hour** (or 6 or 24 hours from the menu beside the button). Every browser must pass
   a challenge; search engines and our own projects pass. It switches itself off. Turn it
   on for `moviespk-api` too only if the flood hits `moviespk-api.vercel.app` directly.
   Challenged and blocked requests are free.
4. **If the account is near a Hobby limit:** raise the edge TTLs (`api/src/policies.ts`),
   pause `healthcheck` and the cron Worker's healthcheck dispatch, and wait. Never upgrade
   to a paid plan (R7).
5. Record it in an issue labelled `incident`: times, source, the rules or modes used, and
   when they were removed.

**Tuning the rate limit** (after P4-03): Firewall → the rule → Edit. Change the limit or
window, save; Vercel keeps the change in the audit log.

## Incident and rollback drill (P4-05, plan §14)

Six exercises run against the procedures above, as written. Times in UTC. Each row: what
was done, how long it took, and whether the procedure needed a fix (fixes are made in the
procedure itself, not only noted here).

**Result (2026-12-03): all six passed; the owner followed the runbook without other help.**
The drill found and fixed two product defects and several procedure gaps:

- **Defect, fixed (#126):** a disabled cinema's page never became a 404 (Next's fetch cache
  keeps the last 200), so a removal request could not be completed.
- **Defect, fixed (#125):** a scraper test depended on which cinemas are enabled, so CI
  blocked disabling a cinema.
- **Configuration, fixed:** the `dev` environment still had the TMDB key revoked in P4-01.
- **Procedures updated:** the site's `/status` lags up to ~10 min (use the API); Vercel
  rollback steps and Undo; revert only on a clean tree; run a purge alone at its prompt; a
  re-scrape restores the current programme only; removal timings are up to ~1 h for the
  cinema page and city count; check a dispatched run's commit; images return only after a
  new deployment; a green run does not prove the image step or TMDB.

| # | Exercise | Date | Start → end | Duration | Result | Procedure fixes |
|---|---|---|---|---|---|---|
| 1 | Broken adapter on a branch → drift issue, last good data shown, `/status` degraded → fix → issue closed | 2026-12-03 | 11:16:03 → 11:20:27 | **4 min 24 s** | **Pass**: issue in 5 s; data kept; API `/status` `drift`; closed itself on recovery | "Data stale"/"Site down": the site's `/status` page lags up to ~10 min (added below) |
| 2 | Vercel rollback of `moviespk-web` and `moviespk-api` to the previous deployment and back | 2026-12-03 | ~11:40 → ~11:50 (owner, within the monitored window) | ~10 min for both projects | **Pass**: 251 checks of `/lahore` and `/api/v1/health` every 5 s, 11:38:40–12:03:41, **0 failures**; API back on #121 (`57f0d87`, Production · Current) | "Site down": rollback is **⋯ → Instant Rollback** on the previous *Production* deployment (lists mix in Preview rows); while rolled back, Vercel does not make new merges live, so always **Undo Rollback** |
| 3 | Scraper revert + `purge_cinema.py --showtimes` + re-run on dev | 2026-12-03 | revert 12:01:29 → 12:01:57; purge + re-run 12:36:03 → 12:37:11 | **28 s** + **68 s** | **Pass**: 48 deleted → 0 → re-scraped 12 (the current programme; past shows are not re-created) | Purge: clean tree before a revert; run the purge command alone; a local dev re-run; expect fewer showtimes after a re-scrape (added to "Purge") |
| 4 | Restore an export into a scratch database (`restore_export.py`) | 2026-12-03 | dispatch 12:40 → restored 12:47:18 | **~7 min** (restore itself **3.7 s**) | **Pass**: fresh production export valid; 26 movies, 24 aliases, 5 cinemas + all indexes; cinema ids = live API; damaged file and `moviespk` without `--force` refused | Export folders other than `restore/` were not git-ignored: `.gitignore` now has `/restore-*/` |
| 5 | Kill switch: disable a cinema → gone from the site within 20 min → re-enable | 2026-12-03 | disable synced 13:36:52; re-enable synced 17:32:10 → back 18:36:31 | lists **< 1 min** both ways; city count 12 / 38 min; cinema page **64 min** to return (stuck before #126) | **Pass after two fixes**: lists, search, near-me and showtimes within a minute; the 20-min target holds for those, not for the cinema page and city count (up to ~1 h: the API's 1-hour edge cache on `/cinemas`, per region) | CI test tied to `cinemas.yml` (#125); disabled cinema page never became 404 (#126); "Removal" step 3 rewritten with measured times |
| 6 | Image kill procedure on dev/preview: images off, dev `workers.dev` off, dev R2 token re-issued, restore, `--rebuild-images` on dev | 2026-12-03 | 18:42 → 19:24 | **~42 min** (each step 2–8 min) | **Pass**: preview placeholders and 0 `workers.dev` requests; dev Worker error 1042 while off, 200 after; production unaffected throughout; new dev R2 token proven by `images.stored` | Worker toggle is under the Worker's **Domains** tab; images come back only after a **new** deployment; a green run does not prove the image step (search the log for `images.failed`); the `dev` environment still had the revoked TMDB key (P4-01 rotation incomplete) |

### Exercise 6: image kill procedure on dev/preview (2026-12-03)

| Time (UTC) | Event |
|---|---|
| 18:41:57 | Baseline: dev Worker serves dev posters (200 `image/webp`); live `/lahore` has its posters |
| ~18:45 → 18:53 | Vercel `moviespk-web`: `NEXT_PUBLIC_IMAGES_ENABLED=false` for **Preview only**; the newest preview (`4300cd8`) redeployed without build cache: `/lahore` placeholders only, Network filter `workers.dev`: **0** of 39 requests. Production checked at 18:53: posters from the Worker, CSP unchanged |
| 18:58:43 | Cloudflare `moviespk-img-dev` → **Domains** tab → workers.dev disabled: dev URL answers `404 error code: 1042`; production Worker 200 (6 posters, w185 and w342) |
| ~19:00 → 19:04 | R2 token `moviespk-scraper-dev-2` deleted; `moviespk-scraper-dev-3` (Object Read & Write, `moviespk-dev` only) created; GitHub `dev`: `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` replaced |
| 19:07:22 | Restore: workers.dev re-enabled → dev posters 200 again; Preview variable removed. The old preview kept placeholders (`NEXT_PUBLIC_*` are fixed at build); a **new** preview deployment showed posters |
| 19:12 | `SCRAPE_ENVIRONMENT=dev`, `scrape-full` for `cinepax-world-trade-center` with `rebuild_images`: green, but every poster `images.failed`: **TMDB 401**: the `dev` environment still had the TMDB key revoked in the P4-01 rotation. Owner updated `dev` `TMDB_API_KEY` |
| 19:23 → 19:24 | Re-run: TMDB 200; `images.stored` × 2 (`uploads: 0`: files present; the existence check is an R2 call with the new token), no `images.failed` → **dev R2 token works**. `SCRAPE_ENVIRONMENT` back to `production` |

### Exercise 5: kill switch (2026-12-03)

Cinema: Universal Cinemas Emporium Mall (Lahore keeps two other cinemas). Baseline 12:48:
in `/api/v1/cinemas`, listed against 17 of today's Lahore movies, its page 200, `/lahore`
"Today at 3 cinemas".

| Time (UTC) | Event |
|---|---|
| ~12:50 | PR #123 (`enabled: false`) opened: **`scraper-test` failed**: `test_probe_targets_first_enabled_cinema_per_adapter` read the real `cinemas.yml` and hard-coded Emporium as the first Vista cinema. Disabling a cinema (also a real removal request) was blocked by CI. Fixed in #125 (the test uses a fixed list). |
| 13:19 | A `scrape-full` ran before #123 was merged (only #125 was): nothing changed. Checking the run's commit ("Merge pull request #123") is now part of the procedure. |
| 13:36:52 | #123 merged; `scrape-full` on `da7b7ee` green: `enabled: false` synced to the database |
| 13:37:44 | Gone from `/api/v1/cinemas` (API and site), the Lahore movie list, `/api/v1/status`, search: **< 1 min** |
| 13:49:17 | `/lahore` "Today at 2 cinemas": **12 min** |
| 14:23 → 14:56 | **The cinema's own page still 200** (fresh renders, `MISS`) although the API answered 404: Next's fetch cache stores only 200 responses (`patch-fetch.js`: `res.status === 200`), so the cached `/cinemas/:id` copy was never replaced: the page would have stayed up indefinitely. Not linked from anywhere meanwhile. |
| 15:11:44 → 15:12:51 | Fix #126 merged (the page looks the cinema up in the enabled list, which always answers 200); `moviespk-web` deployed 15:12:30; page **404** at 15:12:51 |
| 15:17 | Re-enable attempt: the **wrong PR was reverted** (#127 reverted the fix #126, not #123). Corrected with #128 (revert of the revert: fix restored) and #129 (revert of #123: Emporium enabled). Lesson: revert from the PR named in the drill record, and check `main` afterwards (`cinemas.yml` and the fix both). |
| 17:32:10 | `scrape-full` on `0168abe` (#129) green: `enabled: true` synced |
| 17:32:32 | Back in `/api/v1/cinemas` (API and site), the Lahore movie list, `/status`, search: **22 s** |
| 18:10:23 | `/lahore` "Today at 3 cinemas": **38 min** |
| 18:36:31 | The cinema's page 200 again: **64 min**. The site's server reads the list through the API's edge cache (`/api/v1/cinemas`: 1 h, kept per Vercel region), so a region that cached the old list serves it for up to an hour, although checks from Pakistan saw the new list at once. Same bound applies to a removal. |

### Exercise 4: restore an export (2026-12-03)

| Time (UTC) | Event |
|---|---|
| 12:40 | Owner: Actions → `export` → Run workflow (`main`, production) |
| 12:41:11 | Export written (manifest `exportedAt`): movies 26, movie_aliases 24, cinemas 5 |
| ~12:46 | Artifact downloaded and unzipped into `restore-p405/` (git-ignored) |
| 12:47:14 → 12:47:18 | `restore_export.py --input restore-p405 --target-db moviespk_restore_drill` into a local MongoDB (`npm run mongo:dev`, no credentials): "valid", 26 / 24 / 5 documents, indexes ensured, **3.7 s** |
| 12:48 | Checks: indexes on all collections (`title_text`, `location_2dsphere`, `expireAt_ttl`, …); restored cinema ids = live `/api/v1/cinemas`; poster keys present; `showtimes` empty (by design: the next `full` run refills it) |
| 12:48 | Safety: one byte changed in `movies.json.gz` → "export not restored, nothing written: … does not match its sha256" (exit 1); `--target-db moviespk` without `--force` → refused (exit 2) |
| 12:49 | Local MongoDB stopped (in-memory; scratch data discarded) |

### Exercise 3: revert, purge, re-run on dev (2026-12-03)

| Time (UTC) | Event |
|---|---|
| 12:01:29 → 12:01:57 | Throwaway branch: a "bad" commit, `git revert --no-edit HEAD`; `cities.yml` identical to `main` afterwards. The instruction used `git commit -am`, which also swept the uncommitted drill notes into the commit and the revert; recovered from the reflog (commit `4882717`). |
| 12:02 and 12:29 | Two purge attempts **aborted** at the confirmation prompt: the next pasted command was read as the answer. The guard worked; the procedure now says to run the command alone. |
| 12:18:41 | `scrape-full` dispatched with `SCRAPE_ENVIRONMENT=dev` (GitHub `dev` deployment 12:18:43); variable back to `production` at 12:31. |
| 12:36:03 | `purge_cinema.py --cinema cinepax-world-trade-center --showtimes` on `moviespk_dev`, id typed: **48 deleted** |
| 12:36:16 | Dry run: **0** |
| 12:36:45 → 12:36:50 | Local re-run into `moviespk_dev` (`python -m moviespk_scraper run --job full --cinema …`, 4.7 s): `[ok]` 6 movies, 12 valid showtimes |
| 12:37:11 | Dry run: **12** (the current programme; the 48 included past shows kept until their 7-day expiry, which are never shown and not re-created) |

### Exercise 2: Vercel rollback (2026-12-03)

Previous production deployment in both projects: #120 (`8887463`); current: #121
(`57f0d87`); the two differ only in documentation, so the rollback is invisible on the site
and the test is the mechanics and availability. Owner: ⋯ → Instant Rollback in
`moviespk-web` and `moviespk-api`, checked `/lahore` in a browser (16:47 PKT: movies and
posters), then Undo Rollback in both. Availability monitor (Claude Code, every 5 s, site
`/lahore` and API `/api/v1/health`): 251 checks, 0 non-200.

### Exercise 1: broken adapter (baseline 2026-12-03 11:12 UTC)

Baseline: all five cinemas `ok` on `/api/v1/status`; CineStar Township today: 6 movies,
7 shows. Break: branch `drill/broken-adapter` changes the Vista adapter's `div.film-list`
selector (as if the site renamed it). The `production` environment temporarily allows
`drill/*` (owner decision 2026-12-03); the rule is removed afterwards.

| Time (UTC) | Event |
|---|---|
| 11:16:03 | `scrape-full` dispatched on `drill/broken-adapter`, `cinema: cinestar-township-lahore` |
| 11:16:34 | Township run → `drift` (`SchemaDriftError: vista: no div.film-list on the cinema details page`); API `/api/v1/status`: `"status":"drift"`, `lastSuccessAt` unchanged (11:08) |
| 11:16:39 | Issue #122 `[alert] cinestar-township-lahore: drift` opened (5 s) |
| 11:16:43 | Run red (exit 1) |
| 11:17:51 | Last good data still served: Township today 6 movies, 7 shows (= baseline) |
| 11:19:10 | A late GitHub `schedule` run of `scrape-full` on `main` (the backup to the cron Worker) ran the correct adapter |
| 11:19:38 | Township `ok` |
| 11:20:27 | #122 closed by the scraper: "Recovered: … `drift` cleared at 11:19:38Z" |
| ~11:30 | Cleanup: `drill/*` rule removed from `production`; branch deleted (local and GitHub) |

**Observations.** (1) The website's `/status` page never showed Township as degraded: its
copy is cached for up to about 10 minutes (300 s page + 300 s data), longer than this
3-minute incident; the drift run does appear in its run history ("Site changed, fixing").
Use `https://moviespk-api.vercel.app/api/v1/status` for the live state. (2) The recovery
needed no manual step because `main` was never broken; in a real drift every hourly run
fails until the adapter is fixed (procedure "Adapter drift").

## Maintenance log (monthly human commit, P2-06)

| Month | By | What |
|---|---|---|
| 2026-11 | owner | P2-06 evidence and this log (closes #73) |

## Unattended operations run (P2-09, gate G2)

**Window (restarted, ADR-0010):** 2026-11-29 20:07 UTC (the cron Worker's first tick) →
2026-12-02 20:07 UTC. Report: `python scripts/ops_report.py --since 2026-11-29T20:07Z`.

**First window (GitHub cron only, abandoned):** 2026-11-28 16:30 UTC → 2026-11-29 19:48 UTC, on **dev** (owner decision
2026-11-28; the plan says production, which comes after G2 via "Switching from dev to
production"). No manual dispatches of scheduled workflows during the window: only the
schedules count. Fixes go through normal PRs.

Daily report (read-only, public API):

```
python scripts/ops_report.py --since 2026-11-28T16:30Z
```

It lists every run that was not `success` (each must be fixed or explained below), the
longest gap between successful `scrape-full` runs against the freshness targets (12 h
nominal, 18 h alert) and every issue opened or closed.

**Known risk at the start:** GitHub cron delivery for this repository is poor. Since the
hourly cron took effect (workflow change 2026-11-28 11:44 UTC), no scheduled
`scrape-full` had run by 16:24 UTC; the last scheduled run was 03:11 UTC. Earlier, 4 of
about 13 three-hourly slots arrived. The window measures this; the canary's `stale` alert
(18 h) is the safety net.

**Delivery observed, day 1:** about 18% of hourly `scrape-full` slots (3 of ~17) and
`healthcheck` slots (2 of ~17) arrived; the daily canary slot did not. Freshness stayed
within the 12 h nominal only because the gaps happened to stay under 9 h.

**Fix during the window (2026-11-29):** `scrape-canary` moved from daily (`23 4 * * *`) to
every 4 hours (`23 */4 * * *`), so the staleness, robots/terms, storage and purge checks
keep running even when GitHub drops most slots. A closed digest is no longer re-posted by
a later run the same day. `scrape-full` and `healthcheck` schedules are unchanged.

**Decision (2026-11-29, after 27 h):** the canary still had 0 runs and `scrape-full`
about 15% of slots, so the owner chose the Cloudflare cron Worker (ADR-0010). **The window
restarts** when the Worker's first ticks are confirmed; the rows above stay as the record
of GitHub-only scheduling.

**Restarted window (cron Worker):**

| Day (UTC) | Runs (cron Worker / GitHub schedule / manual) | Not-success runs and explanation | Freshness (longest gap) | Issues |
|---|---|---|---|---|
| 1 (11-29 20:07 → 11-30 14:13, ended early by the owner) | scrape-full 21 (19 / 2 / 0), healthcheck 21 (19 / 2 / 0), canary 7 (5 / 2 / 0); every hourly tick delivered | none | 1.0 h: ok; all 5 cinemas `ok`, data as of 14:09 | none (open: #67 digest of 11-28) |

| Day (UTC) | Report | Not-success runs and explanation | Freshness (longest gap) | Issues |
|---|---|---|---|---|
| 1 (11-28 16:30 → 11-29 16:30) | scrape-full 3/3 ok (18:51, 00:27, 08:37); healthcheck 3/3 ok (22:29, 03:43, 13:17); export 1/1 ok (12:34, slot 03:41); **canary 0** (daily 04:23 slot, then 12:23 and 16:23 after the 4-hourly change at 10:17, none delivered) | none | 8.2 h (00:27 → 08:37): ok; data as of 17:41 for all 5 cinemas | none |
| 2 (11-29 16:30 → , in progress at 19:17) | scrape-full 1/1 ok (17:40); canary 0 | none | so far 1.6 h | none |

## Gate G2 review (plan §14), 2026-11-30

| Criterion | Status | Evidence |
|---|---|---|
| Approved cinemas enabled | **Met** | All 5 venues of the P0-08 approval enabled and scraped hourly (`docs/cinema-investigation/README.md`, Scope column); all `ok` at 14:09 UTC. Seats (P2-02) stay gated: no cinema has seats allowed. |
| 3 consecutive unattended days, every run `ok` or explained | **Not met: shortened by owner decision** (waiver, 2026-11-30) | Observed 45 h unattended in two windows, **0 failed runs**: GitHub cron only, 11-28 16:30 → 11-29 19:48 (scrape-full 4/4, healthcheck 3/3, export 1/1 ok; canary never delivered); cron Worker, 11-29 20:07 → 11-30 14:13 (scrape-full 21/21, healthcheck 21/21, canary 7/7 ok). The owner ended the window after 18 h of the restarted run. Two scheduled events of the full window were not observed live: `keepalive` on 12-01 05:07 (dispatched by the Worker; the workflow itself verified by run #1, P2-06) and the day-1 orphan cleanup on 12-01 (verified against the dev bucket, P2-10). Re-check both in the 12-01 maintenance issue. |
| Freshness targets met (§3.2) | **Met** | Longest gap without a successful full run: 9.1 h on GitHub cron, **1.0 h** with the cron Worker (target 12 h, alert 18 h); seats not enabled. |
| Every alert type fired in a test | **Met** (after a fix, 2026-11-30) | failed/blocked/drift (`test_cli.py`, `test_reconcile.py`, live #34, #61); `:drop` escalation (`test_blocked_streak.py`); robots, terms-changed, probe, low-results, stale, stale-seats, atlas storage, digest (`test_canary.py`, `test_canary_db.py`, live digest #67); r2 storage (`test_maintenance.py`); site/images down (`test_healthcheck.py`, live #77, #78); upload-cap and **images: upload** (`test_image_alerts.py`). The review found `[alert] images: upload` (§18.1: uploads failing in 2 consecutive runs) **not implemented**; added in `runner.report_image_failures` with tests before passing this row. |
| Export restore verified | **Met** | Drill 2026-11-28 ("Restore from export" log): restore, live full run, local API. |
| Keepalive recorded | **Met** | keepalive #1 (2026-11-28), issue #73; `docs/free-tier-verification.md` §8.1. |
| Purge and orphan cleanup ran on dev (P2-10) | **Met** | integration-r2 #2 against `moviespk-dev` (91 vs 89 days; 8-day orphan deleted, referenced and 1-day objects kept); scrape-canary runs with the maintenance hook since 11-28. |

**G2 decision: PASSED WITH OWNER WAIVER, 2026-11-30.** All criteria are met except the
length of the unattended run, which the owner shortened from 3 days to the 45 h observed
(0 failures). Accepted risk: a fault that shows only over several days (token expiry,
monthly jobs, slow drift) was not seen in the window; the canary (every 4 h), the hourly
health check and the 12-01 maintenance issue cover it. Carried forward: the production
switch-over ("Switching from dev to production"); scheduling now depends on the cron
Worker token (expires 2027-11-01, monthly checklist; replaced 2026-12-01 in the P4-01 rotation, the new one expires **2027-12-01**).

## Gate G3 review (plan §14), 2026-12-01

| Criterion | Status | Evidence |
|---|---|---|
| Every endpoint covered by API tests | **Met** | All 11 routes of `api/src/policies.ts` appear in at least two test files (`api/test/health.test.ts`, `cities.test.ts`, `endpoints.test.ts`, `p3-endpoints.test.ts`), plus the per-route policy table test (`policies.test.ts`: schema, cache headers, payload cap, 400 on unknown parameters) and the contract test against `shared/` schemas; 153 tests, `ci-api` green on `main` (#100 fixed the flaky in-memory MongoDB start). |
| All routes live with real data | **Met** (2026-11-30 19:00–19:15 UTC) | `https://moviespk-web.vercel.app` (production deployment of `main` f9c0776, reading `moviespk_dev`): `/`, `/lahore`, `/karachi`, `/islamabad`, `/movies/sanjog-2026`, `/cinemas/cinestar-township-lahore`, `/cinemas/cinepax-ocean-mall`, `/near-me`, `/search`, `/about`, `/privacy`, `/status`, `/sitemap.xml`, `/robots.txt` → 200; `/no-such-page` → 404. Posters from `moviespk-img-dev` (200 `image/webp`, 16–45 KB); the movie hero is the only `fetchpriority="high"` image and the only w780 candidate; CSP `img-src 'self' https://moviespk-img-dev.moviespk.workers.dev data:`. City lists after the midnight refresh (00:15 PKT): `/` and `/lahore` 16 posters, `/karachi` 10, `/islamabad` 3, none w780 (limit 18). |
| E2E (including P3-14 image checks) and Lighthouse green | **Met** | `ci-web` #192 (PR #102) and #193 (`main`): unit tests, 37 Playwright tests (3 user flows, foundation, routes, 10 image checks incl. the kill-switch build), Lighthouse CI on `/` (LCP 759 ms, script 171 KB gzipped of 200 KB; `docs/performance.md` §5). |
| Network assertion of no coordinates | **Met** | `web/e2e/flows.spec.ts` flow 1 and flow 2 check every request URL of the page for the user's coordinates (none); green in CI. |

**Findings during the review:**

1. **Production web had no posters** (fixed by the owner, 2026-11-30). The live site
   rendered the placeholder for every poster. First the production build had no usable
   image base; then `NEXT_PUBLIC_IMAGE_BASE` pointed at the production Worker
   (`moviespk-img`), which returns 404 for the dev bucket's keys. Set to the dev Worker
   (`https://moviespk-img-dev.moviespk.workers.dev/img`, Production and Preview) and
   redeployed; posters load. Step 5 of "Switching from dev to production" moves it to the
   production Worker with the data.
2. **Just after midnight PKT, "today" could show the previous day for about 15 min.**
   Request URLs without `date` meant "today"; the copy cached before 00:00 PKT (no shows
   left that evening) was served until the edge TTL (300 s) and stale window ran out, and
   the city pages regenerate every 300 s. Observed on 12-01: every city page showed "No
   showtimes found" until 00:14–00:15 PKT, while the API itself returned today's 23 Lahore
   movies from 00:03 (three cache layers: the API edge, the Next data cache and the 300 s
   page regeneration). **Fixed** on branch `fix/midnight-date-rollover`: the server-side
   requests of the city and cinema pages carry the PKT date (a cache entry per day); city
   pages check the day in the browser and load the new day's list by its date when the
   page was built the day before (`web/src/components/CityMovies.tsx`; a device clock more
   than a day off is ignored; on an error the server's list stays); the API accepts
   yesterday (always empty) so a request built at 23:59:59 that arrives after midnight is
   not a 400. Tests: API (yesterday → 200 and empty, two days back → 400, the window never
   starts before now), web unit (same day: no request; after midnight: the new day by date;
   wrong clock; error fallback), E2E `web/e2e/midnight.spec.ts` (browser clock at 00:05 PKT
   tomorrow on a page built today → tomorrow's list). Live check across a real midnight
   after the deploy: see "Midnight rollover check" below.

**G3 decision: PASSED, 2026-12-01.** Carried forward: the production switch-over (data,
image base, healthcheck) and the live midnight check of finding 2.

### Midnight rollover check (after the fix is deployed)

Just after 00:00 PKT, open `/lahore` in a browser: it should list the new day's movies at
once (or "Loading today's showtimes…" for a moment), not "No showtimes found". In the
network panel, one request `/api/v1/movies?city=lahore&date=<new day>` appears when the
page was built before midnight.

| Date (PKT) | Result |
|---|---|
| _pending_ | |

## Live observations (P1-13 acceptance)

| Date (UTC) | Check | Run | Result |
|---|---|---|---|
| _pending_ | Manual dispatch writes to dev (`scrape_runs` ok, showtimes in `moviespk_dev`) | | |
| 2026-11-26 10:43 | A scheduled run fired on its own (note the delay after 02:07 / 14:07 UTC) | scrape-full #6 (event `schedule`, `main` 2d2aac4), 46 s | **OK, late**: green; created 10:43:52 UTC, i.e. the 02:07 slot delivered **8 h 36 min late** (after the workflow was disabled and re-enabled at about 08:20). The 14:07 slot had not fired by 14:44 UTC. GitHub's scheduler is unreliable here; the canary staleness alert (full over 18 h, P2) is the safety net. |
| 2026-11-26 14:07 | Scheduled slot | — | **Not run**: no run by 16:08 UTC (second slot in a row not run on time). |
| 2026-11-26 08:25 | Forced adapter failure: red run, one `[alert]` issue, GitHub failure email | scrape-full #3 (branch `test/forced-failure`: Packages Mall pointed at the non-existent branch `0000000099`) | **OK**: `[failed] … zero result: no valid showtimes`, exit code 1 (red), issue #34 `[alert] cinepax-packages-mall: failed` created, GitHub failure email received. |
| 2026-11-26 08:33 | Recovery: next ok run closes the issue | scrape-full #5 (`main` 2d2aac4), 45 s | **OK**: green; issue #34 closed (completed) with "Recovered: `cinepax-packages-mall` ran `ok` at 2026-11-26T08:33:12Z". (Run #4 also failed because the test branch had been merged into `main` by mistake, PR #33; reverted before #5.) |

### Forcing a failure safely

Use a throwaway branch and **dispatch the workflow on that branch** (Run workflow → "Use
workflow from"). Never open a pull request for it: GitHub offers "Compare & pull request"
after the push, and merging it breaks the scheduled runs on `main` (happened once, PR #33,
reverted). Delete the branch afterwards.

Since P4-01 the `production` environment accepts runs from `main` only, so a run
dispatched on a test branch while `SCRAPE_ENVIRONMENT=production` is rejected before it
starts. For a drill on a test branch, set `SCRAPE_ENVIRONMENT=dev` for its duration (the
drill then uses dev data and the dev bucket) and set it back to `production` afterwards.

## End-to-end demo (P1-17)

| Date (UTC) | Check | Result |
|---|---|---|
| 2026-11-26 16:08 | A real first-cinema showtime through the production API | **OK**: `https://moviespk-api.vercel.app/api/v1/movies/belkis-2026/showtimes?city=lahore&date=2026-11-27` → Cinepax Packages Mall, 27 Nov 23:00 PKT, Screen 4, booking link (dev data). |
| 2026-11-26 17:03 | README quickstart run end to end on Windows | **OK**: `npm run mongo:dev` → indexes → real scrape of Packages Mall (1 ok) → local API (`db: ok`, 4 movies tomorrow) → local web lists the cities and its `/api` rewrite reaches the local API. |
| 2026-11-28 12:29 | A real showtime and its poster in a browser | **OK** (owner): `https://moviespk-api.vercel.app/api/v1/movies/hexed-2026/showtimes?city=lahore&date=2026-11-29` → Hexed at Cinepax Packages Mall 29 Nov 13:15 and 15:00 PKT, `posterKey` `movies/6b08dedf90bcf1349ae4a3f0/poster-84b7da34`; `https://moviespk-img-dev.moviespk.workers.dev/img/movies/6b08dedf90bcf1349ae4a3f0/poster-84b7da34-w342.webp` shows the poster. (Dev data: the scraper still writes to `moviespk_dev`/`moviespk-dev`, so the dev Worker serves the posters until the production switch.) |

## Gate G1 review (plan §14)

| Criterion | Status | Evidence |
|---|---|---|
| `scrape-full` schedule ran unattended at least twice | **Met** | 5 scheduled runs, all success (#6-#10, 2026-11-26 10:43 → 2026-11-28 03:11 UTC); delivery by GitHub is irregular (see the schedule note above) |
| Idempotency test green | **Met** | `scraper/tests/integration/test_upsert.py::test_running_the_fixture_pipeline_twice_is_identical`, in `ci-scraper` |
| A forced zero-result opens exactly one issue and changes no data | **Met** | scrape-full #3 (2026-11-26) → issue #34, closed by #5; a failed run writes only `scrape_runs` (`test_reconcile.py` proves no showtime changes) |
| A forced failure opens exactly one issue and changes no data | **Met** (2026-11-28) | scrape-full #12 on throwaway branch `test/forced-blocked` (Packages Mall pointed at `https://web.cinepax.invalid`): robots.txt `ConnectError` → `disallow_all` → `[blocked]`, 0 rows, exit 1, issue #61 `[alert] cinepax-packages-mall: blocked` (labels `alert`, `alert:blocked`); the 13 visible showtimes were identical before (12:38) and after (12:45); recovery #13 on `main` closed #61 with "Recovered" at 12:46:39 UTC. Branch deleted. |
| `/api/v1/movies/:slug/showtimes` via `https://moviespk-web.vercel.app/api/v1/...`: correct PKT day, edge HIT on the second request | **Met** (2026-11-28 12:37 UTC) | `hexed-2026`, `date=2026-11-29`: MISS then HIT; both shows (13:15, 15:00 PKT) on 2026-11-29 |
| A first-cinema poster loads from the Worker URL with `Cf-Cache-Status: HIT` on the second request | **Met** | P1-21, `docs/performance.md` §3 |

**G1 decision: PASSED, 2026-11-28.** Every criterion is met on the dev database and the
dev bucket. Carried forward: GitHub's scheduler delivers only part of the hourly slots
(the canary staleness alert in P2 is the safety net); the API cold start is a recorded
risk (`docs/performance.md` §1); production switch-over steps are in "Switching from dev
to production" above.


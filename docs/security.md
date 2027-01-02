# Security audit record

The plan §12.1–§12.5 checklist as a dated audit record (P4-01), followed by the Z1 cost
audit and the credential-rotation log. Re-ticked at each quarterly review (plan §18.2):
add a dated column or a new "Review" section; never delete old results. **No secret
values here**: names, dates and results only.

Status values: **Met** (verified, evidence given) · **Owner** (needs a dashboard check by
the owner; fill in the date and evidence) · **Partial** (part met, remainder named) ·
**Explained** (not met as written; the reason is recorded and owner-approved).

## 1. Checklist (plan §12), audit of 2026-12-01

Repository and live checks by Claude Code on 2026-12-01; dashboard facts from
`docs/infrastructure.md` (owner-checked 2026-11-25) until re-checked below.

### 12.1 Secrets and repository

| # | Item | Status | Evidence | Date | Notes |
|---|---|---|---|---|---|
| 1.1 | GitHub secret scanning and push protection on | **Met** (P0 record) | `docs/infrastructure.md`: owner test 2026-11-25, a fake token push was blocked; no change since. | 2026-11-25 | Re-check at the quarterly review. |
| 1.2 | `gitleaks` in pre-commit and CI | **Met** (explained) | `.pre-commit-config.yaml` (gitleaks hook); `.github/workflows/ci-secrets.yml` runs on **every** PR and push with no path filter and is a required check (`gitleaks`). Full-history scan 2026-12-01: gitleaks 8.30.1, 105 non-merge commits (all of them; 81 merges have no own diff), **no leaks found**. | 2026-12-01 | One repo-wide required workflow instead of a gitleaks step inside each CI workflow: same coverage (every change passes it), one place to maintain. |
| 1.3 | `.env.example` with names only | **Met** | Values are only local defaults (`localhost`, `moviespk_dev`, empty keys). | 2026-12-01 | |
| 1.4 | Secrets only in GitHub environments `production` (main only) and `dev`, and in Vercel; Cloudflare credentials only in GitHub environments; `images-approval` with the owner as required reviewer | **Met** (after a fix) | GitHub API (public), 2026-12-01: `images-approval` has required reviewer `discortx` and a branch policy; `production` had **no** branch policy; the owner added **Selected branches: `main`** on 2026-12-01 (API now shows `custom_branch_policies: true`, rule `branch_policy`). `dev`: none (allowed). Secret names: `docs/infrastructure.md`. | 2026-12-01 | Consequence: a workflow dispatched on a test branch can no longer use `production`; failure drills on a test branch need `SCRAPE_ENVIRONMENT=dev` while they run (runbook, P4-04/P4-05). The cron Worker's GitHub token is a Cloudflare Worker secret (ADR-0010). |
| 1.5 | `pull_request` workflows never reference secrets | **Met** | All 6 workflows that use `secrets.` trigger only on `push`, `schedule` or `workflow_dispatch` (parsed `on:` keys). | 2026-12-01 | |
| 1.6 | Actions pinned to SHAs; Dependabot for pip, npm, github-actions; `pip-audit` / `npm audit --omit=dev` in CI | **Met** (after a fix) | 0 unpinned `uses:` lines in 14 workflows. Audits in `ci-scraper`, `ci-api`, `ci-web`, `ci-images-worker`, `ci-cron-worker`. Dependabot: `/scraper`, `/api`, `/web`, `/scripts`, `/images-worker`, `/` (actions) and **`/cron-worker`, added in this audit** (it was missing since P2-09). | 2026-12-01 | |
| 1.7 | Minimal `permissions:`; repo default `GITHUB_TOKEN` read-only | **Met** | Every workflow starts with `contents: read`; additions only where needed: `issues: write` (scrape-full, scrape-canary, healthcheck), `actions: write` (keepalive). Repo default read-only: owner-checked 2026-11-25 (`docs/infrastructure.md`), no change since. | 2026-12-01 | |
| 1.8 | Leak response: rotate first, then clean up; record in an issue | **Met** | Runbook section "Credential leak" (added in this audit). One past case: the cron Worker's GitHub token appeared in a screenshot in a chat during P2-09; see the rotation log (§3). | 2026-12-01 | |

### 12.2 Database

| # | Item | Status | Evidence | Date | Notes |
|---|---|---|---|---|---|
| 2.1 | Two Atlas users: scraper `readWrite` on `moviespk`, API `read` on `moviespk`; a separate dev user on `moviespk_dev` | **Explained** (owner-approved 2026-12-01) | Users: scraper (readWrite on `moviespk` and `moviespk_dev`), api (read on `moviespk` and, as the dev-data period showed, `moviespk_dev`); the api user's write is rejected (row 2.3). | 2026-12-01 | **No separate dev user**: the owner keeps the two shared users. Accepted risk: a leaked scraper password also reaches dev data and the reverse; both passwords were rotated 2026-12-01 and live only in GitHub environments and Vercel. |
| 2.2 | 32+ character random passwords; TLS; network access `0.0.0.0/0` (accepted) | **Met** | Both passwords regenerated with Atlas's "Autogenerate Secure Password" on 2026-12-01 (§3); TLS is Atlas's default (`mongodb+srv`); `0.0.0.0/0` recorded in `docs/infrastructure.md`. | 2026-12-01 | `0.0.0.0/0` accepted: Actions and Vercel have no fixed IPs. |
| 2.3 | The API cannot write | **Met** | `scripts/check_db_access.py` with the **rotated** API password on `moviespk`: `OK   api user is read-only` (owner, 2026-12-01). The scraper check was skipped in that run; the scraper user's writes are shown by the green production `scrape-full` runs from 2026-12-01 16:17 UTC. | 2026-12-01 | Earlier result: OK on 2026-11-25 (`moviespk_dev`). |

### 12.3 API and web

| # | Item | Status | Evidence | Date | Notes |
|---|---|---|---|---|---|
| 3.1 | Zod on every route; unknown parameters rejected; `lat[$ne]=1` → 400 | **Met** | `api/src/policies.ts` (strict schema per route, `policies.test.ts`); live: `GET /api/v1/movies?city=lahore&lat[$ne]=1` → **400** "Unrecognized key". | 2026-12-01 | |
| 3.2 | `helmet`; CORS allow-list; no request bodies; no stack traces | **Met** | Live `/api/v1/health`: HSTS, `X-Content-Type-Options`, `X-Frame-Options`, CSP `default-src 'self'`, CORP/COOP. CORS: only `CORS_ALLOWED_ORIGINS` get the header; live: no origin gets it (the list is empty, the strictest setting; the site is same-origin through its rewrite). `POST` → 404 JSON; unknown route → `{"error":{"code":"not_found"}}`, no stack. | 2026-12-01 | |
| 3.3 | Web CSP (`default-src`, `img-src`, `script-src`, `frame-ancestors 'none'`, `Referrer-Policy`) with header tests | **Explained** (owner-approved 2026-12-02; P4-02) | `web/next.config.ts`: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self'; img-src 'self' <image origin> data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`, plus `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Permissions-Policy`. Tests: `web/test/headers.test.ts` (image host the only external origin; kill switch → none), `web/e2e/csp.spec.ts` (10 routes, zero violations, page interactive, posters load). Live 2026-12-01 20:08 UTC: all headers present; 0 CSP violations over 11 routes in Chromium, posters from the Worker only, filters work. | 2026-12-02 | **`'unsafe-inline'` for scripts instead of `script-src 'self'`**: the App Router writes page data as inline scripts; `script-src 'self'` blocked hydration on every route (tested, also with experimental SRI); nonces would require dynamic rendering on every page, ending ISR and page caching. No outside script origin is allowed; no user-written HTML is rendered. |
| 3.4 | Scraped text untrusted: HTML stripped, length-capped; React escaping; `dangerouslySetInnerHTML` only for JSON-LD with `<` escaped | **Met** | `scraper/.../pipeline/validate.py` (`strip_html`; title 200, synopsis 2,000, hall 60 characters); the only `dangerouslySetInnerHTML` is `web/src/components/JsonLdScript.tsx` with `serializeJsonLd` (unit test with a hostile `</script>` title). | 2026-12-01 | |
| 3.5 | Images Worker: allow-list, GET/HEAD only, no secrets, private bucket | **Met** | `images-worker/src`: path regex `^/img/movies/<24 hex>/poster-<8 hex>-w(185\|342\|640\|780)\.webp$`, other methods → 405; `wrangler` config has one R2 binding and no vars or secrets; buckets private (`docs/infrastructure.md`, re-checked in §2 below). | 2026-12-01 | |

### 12.4 Privacy

| # | Item | Status | Evidence | Date | Notes |
|---|---|---|---|---|---|
| 4.1 | The website never sends coordinates; `/cinemas/nearby` only 0.05° values; the API logs no query strings | **Met** | E2E network assertion (`web/e2e/flows.spec.ts`, green in CI); `api/src/policies.ts` `snapped()` (multiple of 0.05, ≤ 2 decimals); `api/src/lib/log.ts` logs the path only. | 2026-12-01 | |
| 4.2 | Geolocation only on a click; location stays in the browser; no cookies; no analytics | **Met** | `features/location` (button only); `web/e2e/foundation.spec.ts` asserts `document.cookie === ""`; no analytics code (source scan in `web/test/info-pages.test.tsx`). | 2026-12-01 | |
| 4.3 | No personal data collected, stored or exported; backups and alerts hold public cinema data only | **Met** | No user accounts, forms or request bodies; the weekly export holds the `movies`, `aliases` and `cinemas` collections only (`services/export.py`). | 2026-12-01 | |
| 4.4 | Images from Cloudflare `workers.dev`, disclosed on `/privacy`; the Worker logs nothing and sets no cookies | **Met** | `/privacy` text (P3-11); the Worker has no `console` calls and sets no `Set-Cookie`; no observability or Logpush in its config. | 2026-12-01 | |

### 12.5 Scraping conduct and public-repo hygiene

| # | Item | Status | Evidence | Date | Notes |
|---|---|---|---|---|---|
| 5.1 | ADR-0001 enforced in code and rechecked daily | **Met** | robots checks in `scraper/.../adapters/base.py` and `core/config.py` (P1-01); canary robots/terms checks every 4 h (P2-03). | 2026-12-01 | |
| 5.2 | Fixtures minimal, no images, cookies or tokens; reviewed in each PR | **Met** | `core/redact.py`; PR template checkbox "Fixture review". | 2026-12-01 | |
| 5.3 | Debug artifacts failure-only, capped, token-stripped, 7-day retention | **Met** | `save_debug` runs only after a parse failure, 2 MB per cinema, `clean_body` strips cookies/tokens; `retention-days: 7` in scrape-full and scrape-canary. | 2026-12-01 | |
| 5.4 | Kill switch: `enabled: false` plus `scripts/purge_cinema.py` | **Met** | Runbook "Purge one cinema's data" (P2-07a), integration test `test_purge_cinema.py`. | 2026-12-01 | |
| 5.5 | No poster images in the repo | **Met** | Image files tracked: `docs/img/firewall-*.png` (screenshots) and `web/e2e/fixtures/poster.webp` (a generated 50 px test image, not a poster). | 2026-12-01 | |

## 2. Z1 cost audit, 2026-12-01

Cloudflare screenshots taken by the owner on 2026-12-01 (`docs/img/security/`); GitHub,
Atlas, Vercel and TMDB from the owner-checked P0 record (`docs/infrastructure.md`,
2026-11-25), unchanged since: no account was upgraded and no card added.

| Check | Expected | Result | Date | Evidence |
|---|---|---|---|---|
| GitHub: no payment method | none | **Pass** | 2026-11-25 | P0 record |
| Atlas: no payment method; free cluster | none; M0 | **Pass** | 2026-11-25 | P0 record |
| Vercel: no payment method; Hobby | none; Hobby | **Pass** | 2026-11-25 | P0 record |
| TMDB: no payment method | none | **Pass** | 2026-11-25 | P0 record |
| Cloudflare: subscriptions | **R2 only** (plus the free Workers plan) | **Pass**: "Workers Free · Active" and "R2 Paid", nothing else | 2026-12-01 | `cf-subscriptions.png` |
| Cloudflare: Workers plan | **Free** | **Pass**: Workers Free (same page; no upgrade) | 2026-12-01 | `cf-subscriptions.png` |
| Cloudflare: zones and other products | none | **Pass**: Domains "No data available" | 2026-12-01 | `cf-overview.png` |
| R2 buckets `moviespk-prod`, `moviespk-dev` | private: no `r2.dev`, no custom domain, no CORS | **Pass**: no custom domain, public development URL disabled, no CORS policy, for each bucket | 2026-12-01 | `cf-r2-prod.png`, `cf-r2-dev.png` (taken in that order; the bucket name is outside the frame). Only these two buckets exist (bucket list seen 2026-12-01). |
| R2 API tokens | bucket-scoped | **Pass**: `moviespk-scraper-dev-2` → `moviespk-dev`, `moviespk-scraper-prod-2` → `moviespk-prod`, nothing else | 2026-12-01 | `cf-r2-tokens.png` |
| Deploy token | Workers Scripts Write, no zones, no R2 | **Pass**: `CF_WORKERS_DEPLOY_TOKEN`, Workers Scripts Write | 2026-12-01 | `cf-deploy-token.png` |
| Billing alert | $1 | **Pass**: "Billing budget alert", budget $1 | 2026-12-01 | `cf-billing-alert.png` (covers R2: P0-12, U-CF3) |

**Z1 result: PASS (2026-12-01).** The only paid product is R2 (OD9); Workers stay Free;
no zone; buckets private; tokens bucket-scoped; the $1 budget alert is set.

## 3. Credential rotation (P4-01)

Every credential used during development is replaced before launch. Order for each: create
the new one → store it (GitHub environment secret, Vercel, or Worker secret) → check a run
or request works → revoke the old one. Names and dates only.

| Credential | Stored in | Rotated (date) | Checked by | Old one revoked |
|---|---|---|---|---|
| Atlas `scraper` password | GitHub `production` + `dev`: `MONGODB_URI_SCRAPER` | 2026-12-01 | `scrape-full` runs green from 16:17 UTC (production) | n/a (an Atlas password change replaces the old one at once) |
| Atlas `api` password | Vercel `moviespk-api`: `MONGODB_URI_API` (then **redeploy**) | 2026-12-01 | `/api/v1/health` → `db: ok`; `check_db_access.py`: read-only OK | n/a (an Atlas password change replaces the old one at once) |
| TMDB API key | GitHub `production` + `dev`: `TMDB_API_KEY` | 2026-12-01 (`production`); **`dev` only on 2026-12-03** | production `scrape-full` green, movies matched. The `dev` environment kept the revoked key until the P4-05 drill (TMDB 401 in a dev run); fixed 2026-12-03, dev run TMDB 200 | yes (regenerating the key invalidates the old one) |
| R2 token `moviespk-scraper-prod` → `moviespk-scraper-prod-2` | GitHub `production`: `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | 2026-12-01 | first production run uploaded posters: keys from `moviespk` answer 200 on `moviespk-img`, 404 on dev | yes, 2026-12-01 (owner screenshot: only the `-2` tokens remain) |
| R2 token `moviespk-scraper-dev` → `-dev-2` → **`-dev-3`** | GitHub `dev`: same names | 2026-12-01; `-dev-3` on 2026-12-03 (P4-05 drill: revoke and re-issue) | `-dev-3`: dev `scrape-full` with `rebuild_images`, `images.stored` with no `images.failed` (2026-12-03 19:24 UTC) | `-dev-2` deleted 2026-12-03 |
| Cloudflare deploy token | GitHub `production`: `CF_WORKERS_DEPLOY_TOKEN` | 2026-12-01 | `deploy-cron-worker` green 16:47 UTC; permission Workers Scripts Write | yes, 2026-12-01 (one deploy token listed) |
| GitHub token for the cron Worker (exposed in a chat screenshot during P2-09) | Cloudflare Worker secret on `moviespk-cron` | 2026-12-01 (**expires 2027-12-01**) | `scrape-full (cron-worker)` dispatched at 17:07 UTC | yes, 2026-12-01 (owner) |

**Found during the rotation (2026-12-01):** an R2 token "R2 Account Token" issued
2026-11-19 (before the project buckets existed), Object Read & Write on a bucket named
`moviespk`, used by nothing in the project and not in any record. **Deleted by the owner
2026-12-01.** No bucket named `moviespk` exists (R2 lists only `moviespk-dev` and `moviespk-prod`).

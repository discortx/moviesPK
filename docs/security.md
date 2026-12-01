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
| 1.1 | GitHub secret scanning and push protection on | **Owner** | `docs/infrastructure.md` (owner test 2026-11-25: a fake token push was blocked) | | Re-check: Settings → Code security. |
| 1.2 | `gitleaks` in pre-commit and CI | **Met** (explained) | `.pre-commit-config.yaml` (gitleaks hook); `.github/workflows/ci-secrets.yml` runs on **every** PR and push with no path filter and is a required check (`gitleaks`). Full-history scan 2026-12-01: gitleaks 8.30.1, 105 non-merge commits (all of them; 81 merges have no own diff), **no leaks found**. | 2026-12-01 | One repo-wide required workflow instead of a gitleaks step inside each CI workflow: same coverage (every change passes it), one place to maintain. |
| 1.3 | `.env.example` with names only | **Met** | Values are only local defaults (`localhost`, `moviespk_dev`, empty keys). | 2026-12-01 | |
| 1.4 | Secrets only in GitHub environments `production` (main only) and `dev`, and in Vercel; Cloudflare credentials only in GitHub environments; `images-approval` with the owner as required reviewer | **Owner** | Names: `docs/infrastructure.md` "GitHub environments". | | Re-check: `production` → Deployment branches = `main` only (the table says "Protection: none", meaning no reviewer; the branch rule still applies). The cron Worker's GitHub token is a Cloudflare Worker secret (ADR-0010), not a GitHub secret. |
| 1.5 | `pull_request` workflows never reference secrets | **Met** | All 6 workflows that use `secrets.` trigger only on `push`, `schedule` or `workflow_dispatch` (parsed `on:` keys). | 2026-12-01 | |
| 1.6 | Actions pinned to SHAs; Dependabot for pip, npm, github-actions; `pip-audit` / `npm audit --omit=dev` in CI | **Met** (after a fix) | 0 unpinned `uses:` lines in 14 workflows. Audits in `ci-scraper`, `ci-api`, `ci-web`, `ci-images-worker`, `ci-cron-worker`. Dependabot: `/scraper`, `/api`, `/web`, `/scripts`, `/images-worker`, `/` (actions) and **`/cron-worker`, added in this audit** (it was missing since P2-09). | 2026-12-01 | |
| 1.7 | Minimal `permissions:`; repo default `GITHUB_TOKEN` read-only | **Met** / **Owner** | Every workflow starts with `contents: read`; additions only where needed: `issues: write` (scrape-full, scrape-canary, healthcheck), `actions: write` (keepalive). Repo default read-only: owner-checked 2026-11-25. | 2026-12-01 | Re-check the repo default: Settings → Actions → General. |
| 1.8 | Leak response: rotate first, then clean up; record in an issue | **Met** | Runbook section "Credential leak" (added in this audit). One past case: the cron Worker's GitHub token appeared in a screenshot in a chat during P2-09; see the rotation log (§3). | 2026-12-01 | |

### 12.2 Database

| # | Item | Status | Evidence | Date | Notes |
|---|---|---|---|---|---|
| 2.1 | Two Atlas users: scraper `readWrite` on `moviespk`, API `read` on `moviespk`; a separate dev user on `moviespk_dev` | **Owner** | `docs/infrastructure.md` lists scraper (readWrite on `moviespk` and `moviespk_dev`) and api (read on `moviespk`). | | The live API reads `moviespk_dev` today, so the api user must also have `read` there, which the record does not show. Record the actual roles. No separate dev user exists (the two users span both databases): either create one or record it as **Explained** with the owner's approval. |
| 2.2 | 32+ character random passwords; TLS; network access `0.0.0.0/0` (accepted) | **Owner** | | | Passwords are set again in the rotation (§3). `0.0.0.0/0` is accepted: Actions and Vercel have no fixed IPs. |
| 2.3 | The API cannot write | **Owner** (after rotation) | `scripts/check_db_access.py` (prints OK/FAIL only): OK on 2026-11-25. | | Re-run with the **rotated** API password: `MONGODB_URI_API=… MONGODB_DB=moviespk python scripts/check_db_access.py` (owner, locally; the URI never goes in chat or a file in the repo). |

### 12.3 API and web

| # | Item | Status | Evidence | Date | Notes |
|---|---|---|---|---|---|
| 3.1 | Zod on every route; unknown parameters rejected; `lat[$ne]=1` → 400 | **Met** | `api/src/policies.ts` (strict schema per route, `policies.test.ts`); live: `GET /api/v1/movies?city=lahore&lat[$ne]=1` → **400** "Unrecognized key". | 2026-12-01 | |
| 3.2 | `helmet`; CORS allow-list; no request bodies; no stack traces | **Met** | Live `/api/v1/health`: HSTS, `X-Content-Type-Options`, `X-Frame-Options`, CSP `default-src 'self'`, CORP/COOP. CORS: only `CORS_ALLOWED_ORIGINS` get the header; live: no origin gets it (the list is empty, the strictest setting; the site is same-origin through its rewrite). `POST` → 404 JSON; unknown route → `{"error":{"code":"not_found"}}`, no stack. | 2026-12-01 | |
| 3.3 | Web CSP (`default-src`, `img-src`, `script-src`, `frame-ancestors 'none'`, `Referrer-Policy`) with header tests | **Partial** | `img-src 'self' <image origin> data:` is sent since P3-14 and tested (`web/e2e/images.spec.ts`). | 2026-12-01 | The rest of the policy is **P4-02**. |
| 3.4 | Scraped text untrusted: HTML stripped, length-capped; React escaping; `dangerouslySetInnerHTML` only for JSON-LD with `<` escaped | **Met** | `scraper/.../pipeline/validate.py` (`strip_html`; title 200, synopsis 2,000, hall 60 characters); the only `dangerouslySetInnerHTML` is `web/src/components/JsonLdScript.tsx` with `serializeJsonLd` (unit test with a hostile `</script>` title). | 2026-12-01 | |
| 3.5 | Images Worker: allow-list, GET/HEAD only, no secrets, private bucket | **Met** | `images-worker/src`: path regex `^/img/movies/<24 hex>/poster-<8 hex>-w(185\|342\|780)\.webp$`, other methods → 405; `wrangler` config has one R2 binding and no vars or secrets; buckets private (`docs/infrastructure.md`, re-checked in §2 below). | 2026-12-01 | |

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

## 2. Z1 cost audit (owner)

Screenshots go in `docs/img/security/` with the file names below (crop out account IDs
and emails if you prefer).

| Check | Expected | Result | Date | Screenshot |
|---|---|---|---|---|
| GitHub: no payment method | none | | | `github-billing.png` |
| Atlas: no payment method; free cluster | none; M0 | | | `atlas-billing.png` |
| Vercel: no payment method; Hobby | none; Hobby | | | `vercel-billing.png` |
| TMDB: no payment method | none | | | (no billing page; note it) |
| Cloudflare: subscriptions | **R2 only** | | | `cf-subscriptions.png` |
| Cloudflare: Workers plan | **Free** | | | `cf-workers-plan.png` |
| Cloudflare: zones and other products | none | | | `cf-overview.png` |
| R2 buckets `moviespk-prod`, `moviespk-dev` | private: no `r2.dev`, no custom domain, no CORS | | | `cf-r2-prod.png`, `cf-r2-dev.png` |
| R2 API tokens | scraper tokens bucket-scoped (prod → `moviespk-prod`, dev → `moviespk-dev`) | | | `cf-r2-tokens.png` |
| Deploy token | Workers Scripts Write, this account, no zones, no R2 | | | `cf-deploy-token.png` |
| Billing alert | $1, includes R2 | | | `cf-billing-alert.png` |

**Z1 result:** _pending owner audit_.

## 3. Credential rotation (P4-01)

Every credential used during development is replaced before launch. Order for each: create
the new one → store it (GitHub environment secret, Vercel, or Worker secret) → check a run
or request works → revoke the old one. Names and dates only.

| Credential | Stored in | Rotated (date) | Checked by | Old one revoked |
|---|---|---|---|---|
| Atlas `scraper` password | GitHub `production` + `dev`: `MONGODB_URI_SCRAPER` | | a scrape-full run in each environment | |
| Atlas `api` password | Vercel `moviespk-api`: `MONGODB_URI_API` (then **redeploy**) | | `/api/v1/health` → `db: ok`; then `check_db_access.py` (12.2, 2.3) | |
| TMDB API key | GitHub `production` + `dev`: `TMDB_API_KEY` | | a scrape-full run (posters matched) | |
| R2 token `moviespk-scraper-prod` | GitHub `production`: `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | | a production scrape run that uploads a poster | |
| R2 token `moviespk-scraper-dev` | GitHub `dev`: same names | | a dev scrape run | |
| Cloudflare deploy token | GitHub `production`: `CF_WORKERS_DEPLOY_TOKEN` | | `deploy-images-worker` / `deploy-cron-worker` run | |
| GitHub token for the cron Worker (exposed in a chat screenshot during P2-09) | Cloudflare Worker secret on `moviespk-cron` | | the next hourly dispatch shows `(cron-worker)` in the run name | |

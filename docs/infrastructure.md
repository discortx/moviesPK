# Infrastructure record

Non-secret facts about every account and environment (plan P0-04, P0-12, Z1). **Never put
secret values here.** Update the "checked" date whenever a fact is re-verified (monthly
check, plan §18.2; P4-01 audit).

## Accounts

| Service | Account / project | Region | Payment method | Checked |
|---|---|---|---|---|
| GitHub | `discortx/moviesPK` (public) | — | none | 2026-11-25 |
| MongoDB Atlas | project `moviespk`, free cluster | Mumbai | none (no card asked at sign-up) | 2026-11-25 |
| Vercel Hobby | `moviespk-web` (root `web/`), `moviespk-api` (root `api/`, Express) | API functions: `bom1` (Mumbai), same region as Atlas (`x-vercel-id` checked 2026-11-25). Web functions and ISR cache: `bom1` since 2026-12-07 (was the `iad1` default; `X-Vercel-Id: bom1::<id>` checked 2026-12-07) | none | 2026-11-25 |
| TMDB | API key (non-commercial) | — | none | 2026-11-25 |
| Cloudflare | account (no zone, no domain) | — | **yes, R2 only** (OD9) | 2026-11-25 |
| Cloudflare (owner's personal account) | zone `wadi.pk`: the project uses only `CNAME cinema` → Vercel, **DNS-only** (OD12). Separate from the project's account. | — | outside the project | 2026-12-13 |

Project contact email (Q6): `kalime5891@gmail.com` (owner-approved for publication 2026-11-25).

## GitHub repository settings (P0-01, P0-03)

- [x] Secret scanning and **push protection** enabled; a fake token pushed to a scratch
      branch is blocked (owner test 2026-11-25).
- [x] Default `GITHUB_TOKEN` permission: **read-only** (owner-checked 2026-11-25).
- [x] `main` protected: PR required; required checks `scraper-test`, `api-test`, `web-test`, `images-worker-test`, `gitleaks`
      (plus `scraper-changes`, `api-changes`, `web-changes`, `images-worker-changes`).
      Jobs skipped by the `changes` gate report as passing, so path
      filtering does not block unrelated PRs.
- [x] Dependabot alerts and version updates enabled.

## GitHub environments

| Environment | Secrets (names only) | Variables | Protection |
|---|---|---|---|
| `production` | `MONGODB_URI_SCRAPER`, `TMDB_API_KEY`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `CF_WORKERS_DEPLOY_TOKEN` | `MONGODB_DB=moviespk`, `R2_ACCOUNT_ID`, `R2_BUCKET=moviespk-prod` | no reviewer (scheduled scraper runs must not wait for approval); **deployment branches: `main` only** (set 2026-12-01, P4-01) |
| `dev` | `MONGODB_URI_SCRAPER`, `TMDB_API_KEY`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | `MONGODB_DB=moviespk_dev`, `R2_ACCOUNT_ID`, `R2_BUCKET=moviespk-dev` | none |
| `images-approval` | **none** | **none** | required reviewer = owner; branches: `main` only |

Repository variable: `SCRAPER_USER_AGENT` = `MoviesPKBot/1.0 (+https://github.com/discortx/moviesPK; kalime5891@gmail.com)`.

## MongoDB users (plan §12.2)

| User | Role | Used by |
|---|---|---|
| scraper | readWrite on `moviespk` and `moviespk_dev` | GitHub Actions |
| api | read on `moviespk` | Vercel `moviespk-api` |

Network access `0.0.0.0/0` (dynamic runner and Vercel IPs); long random passwords.
Verify with `python scripts/check_db_access.py` (prints OK/FAIL only).

| Check (P0-04) | Result | Date | Evidence |
|---|---|---|---|
| scraper user can write to `moviespk_dev` from GitHub Actions | OK | 2026-11-25 | throwaway run `probe-g0`, job `db` (environment `dev`) |
| api user is read-only (write rejected) | OK | 2026-11-25 | `check_db_access.py` run locally by the owner |
| dev R2 token lists `moviespk-dev`, gets AccessDenied on `moviespk-prod` | OK | 2026-11-25 | throwaway run `probe-g0`, job `r2` (P0-12 test) |
| job in `images-approval` runs after the owner's approval | OK: the job paused until the owner approved it | 2026-11-25 | throwaway run `probe-g0`, job `approval` |

## Vercel

| Project | Env vars (names) | Production URL |
|---|---|---|
| `moviespk-api` | `MONGODB_URI_API`, `MONGODB_DB`, `CORS_ALLOWED_ORIGINS`, `LOG_LEVEL` | `https://moviespk-api.vercel.app` (checked 2026-11-25) |
| `moviespk-web` | `API_ORIGIN`, `NEXT_PUBLIC_IMAGE_BASE` (set, 2026-12-01); `NEXT_PUBLIC_SITE_URL` (Production: `https://cinema.wadi.pk`, OD12); `NEXT_PUBLIC_IMAGES_ENABLED` only when the kill switch is needed (unset = images on) | `https://cinema.wadi.pk` (OD12, ADR-0011; custom domain); `https://moviespk-web.vercel.app` (checked 2026-11-25, may be redirected or removed); `API_ORIGIN=https://moviespk-api.vercel.app` |

### Vercel Firewall: rate limiting (P3-03, plan §11.2, A4, R7)

Hobby allows **one rate-limit rule per project**, within 3 custom rules, with 1,000,000
allowed requests; keys IP or JA4; fixed window 10 s to 10 min; actions 429, Deny,
Challenge or Log. Traffic that a rule blocks costs no CDN requests or data transfer
(Vercel docs, checked 2026-11-30). Abuse protection otherwise rests on bounded cache keys
and validation before any DB call (P3-02); in-memory limiting is not used (A4).

| Project | Rule name | Condition | Limit (key, window) | Action | Why |
|---|---|---|---|---|---|
| `moviespk-web` | `api-rate-limit` | Request Path starts with `/api/` | 300 requests, IP, 60 s fixed window | **Too Many Requests (429)** | The public front door: browsers reach the API through the site's `/api` rewrite, so the rule sees each visitor's own IP. |
| `moviespk-api` | `api-rate-limit-observe` | Request Path starts with `/api/` | 300 requests, IP, 60 s fixed window | **Log** (blocks nothing) | Vercel's docs do not say which client IP a project sees for requests that arrive through another project's rewrite. If it were Vercel's address, an enforced per-IP rule here would throttle the whole site. The log shows it; P4-03 decides whether to enforce. |

Values are a starting point (plan: "about 300 req/60 s/IP; tune after P4-03"). A page view
makes a handful of API calls, most of them edge hits.

**Published 2026-11-30** (both rules enabled; owner screenshots below).

**Burst check, 2026-11-30 14:54 UTC** (320 requests, 16 in parallel, from one IP, to
`https://moviespk-web.vercel.app/api/v1/cities`): 85 × 200, then 235 × **403** with
`X-Vercel-Mitigated: challenge` and the "Vercel Security Checkpoint" page
(`Retry-After: 30`). Vercel's **built-in platform protection** challenged the scripted
burst after about 85 requests in 12 s, before our 300/60 s rule could answer 429; the IP
stayed challenged for several minutes, including the home page; the direct
`moviespk-api.vercel.app` domain still answered 200. Consequences:
- crude single-source floods are stopped by the platform for free (challenged requests
  are not billed); browsers pass the challenge automatically;
- a scripted burst cannot demonstrate our 429 rule, and the question of which IP the API
  project sees behind the rewrite stays open: both move to **P4-03** (load test with
  several sources and browser-like pacing; read `api-rate-limit-observe` in the API
  project's Firewall → Traffic).

**P4-03 (2026-12-02): rate-limit test skipped by owner decision.** Demonstrating the
300/60 s rule needs about 320 requests a minute from one IP, which Vercel's platform
protection challenges first (see the burst check above), and would lock the owner's own IP
out of the site for several minutes. Status: both rules published as configured (above);
the 429 rule is **not demonstrated**; the API project's `api-rate-limit-observe` stays on
Log, so the open question (which client IP the API project sees behind the rewrite) stays
open and blocks nothing. Revisit only if real traffic shows abuse (the rule's Traffic view
then answers it without a test).

Screenshots: `docs/img/firewall-web.png`, `docs/img/firewall-api.png` (rule visible in the
project's Firewall settings; the acceptance evidence for P3-03).

**Attack Mode** (free on all plans; challenged requests are not billed): see the runbook
section "Traffic flood". It challenges every visitor's browser; known bots and the
account's own projects pass. Standalone API clients may be blocked while it is on.

## Cloudflare (P0-12)

Owner-checked 2026-11-25.

| Fact | Value |
|---|---|
| Subscriptions (Billing → Subscriptions) | **R2 only** |
| Workers plan (Workers & Pages → Plans) | **Free** |
| `workers.dev` subdomain | `moviespk.workers.dev` (Worker URL: `https://moviespk-img.moviespk.workers.dev`) |
| Poster Workers (P1-20) | prod `moviespk-img` → `https://moviespk-img.moviespk.workers.dev` (bucket `moviespk-prod`); dev `moviespk-img-dev` → `https://moviespk-img-dev.moviespk.workers.dev` (bucket `moviespk-dev`). Deployed only by `deploy-images-worker.yml` (prod after `images-approval`). **First deploy 2026-11-28** (run 46138021098: dev, then prod after owner approval); both pass the smoke test. |
| `NEXT_PUBLIC_IMAGE_BASE` (Vercel `moviespk-web`) | **Now** `https://moviespk-img-dev.moviespk.workers.dev/img` (Production and Preview, 2026-12-01): the data is dev, and dev posters live in `moviespk-dev`. Becomes `https://moviespk-img.moviespk.workers.dev/img` at the production switch-over (runbook step 5). The only place the image host appears (plan §11.3.4). |
| Buckets | `moviespk-prod`, `moviespk-dev`: **private** (no `r2.dev`, no custom domain, no CORS) |
| Budget alert | $1 to the owner's email; **includes R2** (resolves U-CF3) |
| R2 tokens | `moviespk-scraper-prod` (Object Read & Write, `moviespk-prod` only) → env `production`; `moviespk-scraper-dev` (`moviespk-dev` only) → env `dev`. Dev token denied on prod: tested 2026-11-25 |
| Deploy token | `CF_WORKERS_DEPLOY_TOKEN`: Workers Scripts Write, this account only, no zones, no R2 → env `production` |

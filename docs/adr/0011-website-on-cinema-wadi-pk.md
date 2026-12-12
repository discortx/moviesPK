# ADR-0011: Serve the website on `cinema.wadi.pk` and rename the product "Cinema Ki Wadi"

- **Status:** **Accepted** by owner decisions **OD12** and **OD13**, 2026-12-12 (`plan.md` §3.3).
- **Date:** 2026-12-12
- **Supersedes in part:** OD2 ("no custom domain, and no subdomain of any domain the owner owns") for the **website only**; OD1 (product name "MoviesPK").
- **Does not change:** OD4/OD9 (cost), OD5 (non-commercial), OD7 (Express API on Vercel), OD10 (images on `*.workers.dev`, no Cloudflare zone on the project's account), ADR-0001 (robots.txt), ADR-0009 (R2 and the image Worker).

## Context

OD2 ruled out a custom domain because the plan had no budget for one and nothing that needed one. The owner now owns `wadi.pk`, which is personal and non-commercial, and wants this project at `cinema.wadi.pk`. The domain is paid for outside this project, so the project's cost stays $0 (OD4). The owner also chose a new product name, **Cinema Ki Wadi**, to match the address. "MoviesPK" had been treated as a working name since 2026-12-07.

## Decision

1. **Website.** `cinema.wadi.pk` is added as the production domain of the Vercel Hobby project `moviespk-web`. Custom domains are free on Hobby, and Vercel issues and renews the TLS certificate.
   - DNS: one `CNAME` record, `cinema` → the target Vercel shows in the project's Domains settings, at whichever DNS host serves `wadi.pk`. No other record in `wadi.pk` changes.
   - `NEXT_PUBLIC_SITE_URL=https://cinema.wadi.pk` in `moviespk-web` (Production), so canonical URLs, the sitemap, `robots.txt`, Open Graph and JSON-LD all use the new address.
   - The old `moviespk-web.vercel.app` address can either redirect (308) to `cinema.wadi.pk` or be removed from the project's domains. The owner chooses. Canonical tags already point at `cinema.wadi.pk` either way.
2. **API: unchanged.** `moviespk-api.vercel.app` stays the API's production domain and the `/api/*` rewrite target (`API_ORIGIN`, §17.1). Browsers still reach the API same-origin at `https://cinema.wadi.pk/api/v1/...`. **Do not remove `moviespk-api.vercel.app`:** the rewrite, the health check and the watch script depend on it. `CORS_ALLOWED_ORIGINS` stays empty (same-origin through the rewrite, `docs/security.md` 3.2).
3. **Images: unchanged.** Posters stay on `moviespk-img.<account>.workers.dev` (OD10). The project's Cloudflare account gets no zone, and no Cloudflare CDN or WAF is used. *(Amended 2026-12-13: `wadi.pk`'s DNS turned out to be a zone on the owner's personal Cloudflare account, separate from the project's. That is allowed: the project adds only the `cinema` record there, and it must stay DNS-only, with no proxy, rules, Workers routes or custom domains.)*
4. **Name.** The visible name becomes **Cinema Ki Wadi**: site header, page titles, metadata, Open Graph `siteName`, and wording in the docs. It is set once in `web/src/lib/site.ts` (`SITE_NAME`).
   - Infrastructure IDs keep their `moviespk` names: Vercel projects `moviespk-web`/`moviespk-api`, buckets `moviespk-prod`/`moviespk-dev`, Worker `moviespk-img`, databases `moviespk`/`moviespk_dev`, the Python package `moviespk_scraper`, the `MOVIESPK_E2E` flag and the browser storage key `moviespk.location.v1`.
   - Visitors and search engines never see these IDs. Renaming them would mean redeploys, credential rotation and data moves for no SEO or user benefit.
   - The scraper's User-Agent is a GitHub variable (`SCRAPER_USER_AGENT`), not code. The owner may change it to `CinemaKiWadiBot/1.0 (+https://cinema.wadi.pk/about; <contact email>)`. The robots matcher derives its product token from whatever the variable holds.

## Consequences

- One more external dependency: the DNS host for `wadi.pk`, and the `wadi.pk` registration itself. If either lapses, the site is unreachable at `cinema.wadi.pk`. The fallback is to give `moviespk-web` a `*.vercel.app` domain again (Settings → Domains) and point `NEXT_PUBLIC_SITE_URL` at it while `wadi.pk` is fixed (runbook "Site down"). *(Amended 2026-12-13: the old `moviespk-web.vercel.app` was removed, so it has to be added back first, if the name is still free.)*
- The domain renewal is the owner's, outside the project budget. The project still has no payment method other than R2's (Z1).
- Search engines re-index under the new host. Search Console verification for `cinema.wadi.pk` is optional and free (a DNS TXT record).
- The hourly health check (`healthcheck.yml`) and `scripts/watch_day.mjs` check `https://cinema.wadi.pk`. The domain must answer before the change that switches them is merged, or the health check opens a site-down alert.

## Owner steps (in order)

1. Vercel → `moviespk-web` → Settings → Domains → add `cinema.wadi.pk` and note the CNAME target shown.
2. At `wadi.pk`'s DNS host, add `CNAME cinema <that target>`. Wait until Vercel shows the domain as valid and the certificate as issued.
3. Vercel → `moviespk-web` → Settings → Environment Variables → set `NEXT_PUBLIC_SITE_URL=https://cinema.wadi.pk` for Production, then redeploy production. `NEXT_PUBLIC_*` values are inlined at build time.
4. Check that `https://cinema.wadi.pk/`, `/api/v1/health` (through the rewrite), `/sitemap.xml` and `/robots.txt` all answer 200, and that the sitemap URLs use `cinema.wadi.pk`.
5. Merge the change that renames the site and points the health check at the new address.
6. Optional: redirect or remove `moviespk-web.vercel.app`; update the `SCRAPER_USER_AGENT` variable. *(Done 2026-12-13: removed; it answers 404. The User-Agent is unchanged.)*

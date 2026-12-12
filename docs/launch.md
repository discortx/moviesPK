# Soft launch and watch week (P4-06)

Production runs on `https://cinema.wadi.pk` (OD12; before 2026-12-12 `https://moviespk-web.vercel.app`) with production data
(`moviespk`, posters from `moviespk-img`). The soft launch shares it with a few testers; it
is **not announced**. For 7 days the site is checked once a day; at the end the owner goes
through the plan §21 checklist below and records **GO** (or NO-GO) in
`docs/adr/0008-zero-cost-architecture.md`.

## Daily routine (about 15 minutes)

1. **Run the check** (public data only, no credentials):
   ```
   node scripts/watch_day.mjs
   ```
   Paste its "Log row" into the table below and add anything it flags.
2. **Open issues:** every `[alert]` it lists must be explained in the Notes column (cause,
   fixed or accepted). Read the newest `[digest] unmatched titles` issue (the unmatched
   queue); handle it with the alias review (runbook "Alias review") at least once this week.
3. **Dashboards** (one number each, into the table): Vercel Usage (function invocations,
   both projects), Atlas Metrics (peak operations/s), Cloudflare `moviespk-img` Metrics
   (requests yesterday), Cloudflare Billing → Billable usage (R2 Class A / Class B, cost).
4. **Testers:** note anything they report (and fix or accept it).

## Cinemas added during the watch (owner decision 2026-12-05)

Six Cinepax branches were added on 2026-12-05, before GO, by owner decision: Amanah Mall
(Lahore), Jinnah Park (Rawalpindi), HotelOne (Faisalabad), Boulevard Mall (Hyderabad), Mall
of Sialkot (Sialkot), Nayyar Mall (Gujrat), all with seat status. **For GO**, the §21 "7
consecutive days" row is judged on the original five cinemas, which have the full week; the
G0 scope (≥ 5) is met by them alone. The six get their own 3-day watch (guide step 9) in the
same log: their freshness counts from 2026-12-05, and their first runs are a warm-up (count
alerts are checked by hand for the first day). Later on 2026-12-05 five more were added the same way: Universal The Grand Mall (Multan),
CineStar Xinhua Mall and DHA Raya (Lahore), CineStar Xin Mall (Sargodha), and Cinepax Kings
Mall with **Gujranwala** added as a city (16 cinemas, 11 cities). The same GO rule applies.
Also on 2026-12-05, a new adapter (schedules platform) added The Arena and CineGold Plex in
Islamabad, Lahore and Karachi (6 cinemas; 22 in all), with POST support in the scraper's
HTTP client. Their first runs from GitHub are the reachability check (adding-a-cinema step 8).

## Watch log

Day 0 is the start (2026-12-04). Freshness = worst hours since a cinema's last successful
full run (target under 12 h). Runs = scrape-full in the last 24 h / failed.

| Day | Date (PKT) | Freshness | Runs | Issues open | Vercel inv. (30 d) | Atlas peak | Worker req. (day) | R2 A / B, cost | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 0 | 2026-12-04 21:25 | 0.3 h | 29 / 2 | 0 alert, 3 digest | 3.4K (P4-03) | 0.6 ops/s (P4-03) | 130 in 7 d (P4-03) | 504 / 436, $0.00 (P4-03) | The 2 failures: "zero result: no valid showtimes" for one Cinepax cinema at 00:07 (Packages, #130) and 01:07 PKT (Ocean, #131) on 12-04, each recovered next run. Not seen on earlier nights; **watch midnight runs**: if it recurs, Cinepax empties its listing at the day change and the rule should tolerate one empty run. Also #124 (Township, count guard 4 < 50% of 9, 12-03 18:08 PKT, recovered in 12 min): watch. |
| 1 | | | | | | | | | |
| 2 | | | | | | | | | |
| 3 | | | | | | | | | |
| 4 | | | | | | | | | |
| 5 | | | | | | | | | |
| 6 | | | | | | | | | |
| 7 | | | | | | | | | |

**Real phone over mobile data** (§21 Images, must): on a phone with Wi-Fi **off**, open
`/`, a city page, a movie page, a cinema page and `/near-me` (allow location). Posters load,
times read correctly, no horizontal scrolling, "Book" opens the cinema's site. Record:
date, phone, network, result: _pending_.

## Plan §21 launch checklist

Status: **Met** (evidence given) · **Watch** (proven by the watch week) · **Owner** (a
check or decision by the owner before GO). Evidence checked 2026-12-04 unless dated.

### Cost and accounts

| Item | Status | Evidence |
|---|---|---|
| (must) Payment method only on Cloudflare, only R2, Workers Free; none on GitHub, Atlas, Vercel, TMDB; checked within 7 days with screenshots | **Owner** at GO | Cloudflare screenshots 2026-12-01 (`docs/img/security/`, `docs/security.md` §2). GitHub/Atlas/Vercel/TMDB from the P0 record (2026-11-25): re-check at GO, since 7 days will have passed. |
| (must) Billing alert verified, or its absence recorded | **Met** | $1 budget alert visible: `docs/img/security/cf-billing-alert.png` |
| (must) Usage under 25% of R2 allowances and the Worker daily limit | **Met** | P4-03: R2 0.05% / 0.004%; Worker < 0.2% of a day (`docs/capacity.md`) |
| (must) Usage log started in `docs/capacity.md` with storage, Class A, Class B | **Met** | `docs/capacity.md` "Measured usage at P4-03" |
| (must) §7.2 inventory matches reality; no other service; buckets private; tokens scoped | **Met** | `docs/security.md` §2 (Z1 PASS); `docs/infrastructure.md` |
| (must) Quota projections at 50k page views under 50% | **Met** | P4-03: Vercel ≤ 15.2% (bound), Worker 7.7% / 23.1% peak, R2 ≤ 0.6% |

### Data and operations

| Item | Status | Evidence |
|---|---|---|
| (must) 7 consecutive days: showtimes under 12 h for every enabled cinema, no unexplained staleness alert; seats under 4 h where enabled | **Watch** | Watch log above. No cinema has seats enabled. |
| (must) G0 scope met (≥ 5 for the minimum launch), each with fixtures, robots evidence and map-checked coordinates | **Met** | 5 enabled (`docs/cinema-investigation/README.md`); fixtures for all 5 (`scraper/tests/fixtures/`); evidence in `cinemas.yml` |
| (must) Seat status working or "Seat status not available"; no false seat claims | **Met** | `seats_allowed: true` nowhere; cinema pages show "Seat status not available" |
| (must) Every §18.1 alert type fired in a test and deduplicated; canary robots/terms re-check running, no unreviewed alert | **Met** / **Watch** | G2 review (runbook "Gate G2 review"); canary every 4 h; open alerts: watch log |
| (must) Export restore, keepalive, rollback drill | **Met** | P4-05 exercises 2 and 4; keepalive #1 (P2-06) |
| (must) 6-month purge tested and running daily; export retention 60 days | **Met** | P2-10 (canary maintenance step); `export.yml` `retention-days: 60` |
| Unmatched queue reviewed within 7 days | **Watch** | Daily `[digest] unmatched titles` issues; alias review once this week |

### Images

| Item | Status | Evidence |
|---|---|---|
| (must) Posters load from the Worker on production | **Met** | Live: `/lahore` posters from `moviespk-img.moviespk.workers.dev`; P4-02 browser pass 50/50 |
| (must) `Cf-Cache-Status: HIT` on the second request | **Met** | 2026-12-04: first `MISS`, second `HIT` |
| (must) 200: `image/webp`, `public, max-age=31536000, immutable`, ETag; 404: `max-age=60`; POST 405; query strings and unknown paths 404 | **Met** | 2026-12-04, all as stated (production Worker) |
| (must) CSP `img-src` only `'self'`, the Worker host, `data:`; no violations | **Met** | P4-02 live check: 0 violations over 11 routes; header test |
| (must) Placeholder for movies without a poster and on image errors | **Met** | Live (e.g. Belkis, Avengers re-release show "No poster"); P3-14 404/1027 tests |
| (must) Kill switch → zero image requests | **Met** | P3-14 E2E (kill-switch build); P4-05 exercise 6 (preview: 0 `workers.dev` requests) |
| (must) Image kill procedure rehearsed | **Met** | P4-05 exercise 6 |
| (must) Real phone over mobile data | **Owner** | Section above |

### Product and performance

| Item | Status | Evidence |
|---|---|---|
| (must) All routes live on production over HTTPS with real data | **Met** | 2026-12-04: `/`, three city pages, a movie, a cinema, `/near-me`, `/search`, `/about`, `/privacy`, `/status`, sitemap, robots: all 200 |
| (must) LCP < 2.5 s; landing JS < 200 KB; edge-hit p95 < 300 ms; miss p95 < 1,500 ms | **Met** | P3-13 / P4-02 (LCP ~790 ms, JS 179.6 KB); P4-03 (HIT p95 213 ms, MISS p95 452 ms) |
| (must) Edge cache HIT on every API route family | **Met** | 2026-12-04 second request: `cities`, `cinemas`, `cinemas/nearby`, `cinemas/:id`, `cinemas/:id/showtimes`, `movies`, `movies/:slug`, `movies/:slug/showtimes`, `search`, `status` all `HIT` (`health` is `no-store` by design) |
| (must) Three e2e flows green, no-coordinates assertion, P3-14 image checks | **Met** | `ci-web` on every web change (51 E2E tests) |
| Accessibility checks | **Met** | axe colour contrast in both themes (P3-04, P3-11 E2E) |

### Security and privacy

| Item | Status | Evidence |
|---|---|---|
| (must) Secrets rotated; gitleaks clean on full history; push protection; `production` restricted to `main`; Worker deploy gated by `images-approval` | **Met** | `docs/security.md` (rotation log; 1.1, 1.2, 1.4) |
| (must) API DB user read-only (tested); CSP and headers active; unknown parameters → 400 | **Met** | `docs/security.md` 2.3, 3.1–3.3; P4-02 |
| (must) `/about` and `/privacy` live and accurate | **Met** | `/about` shows the production image base, sources, attribution, contact and removal; `/privacy` discloses Cloudflare |
| (must) Removal procedure rehearsed | **Met** | P4-05 exercises 3 (purge) and 5 (disable), with the fix #126 |

### Documentation and ownership

| Item | Status | Evidence |
|---|---|---|
| (must) Runbook and adding-a-cinema guide validated by the drill | **Met** | P4-05 (P4-04 ticked on its result) |
| (must) Named owners for alias review and adapter maintenance (Q4, Q5) | **Owner** | Plan Q4: the owner, weekly; Q5: at least 4 h a month per 3 cinemas. Confirm at GO. |
| Free-tier verification refreshed within 30 days | **Met** | `docs/free-tier-verification.md` (2026-11-23 to 2026-11-28): valid until about 2026-12-23 |

## Seat status (P2-02)

**Switched on 2026-12-05 by owner decision, during the watch week** (it was planned for after
GO). Before switching, the live Cinepax counts were checked: 96 upcoming shows, none at 0
(Packages 46–107, World Trade Center 50–197, Ocean Mall 27–49), so no "Sold out" was
claimed at switch-on. Steps (as done; also the way back):

1. In `scraper/config/cinemas.yml`, set `seats_allowed: true` on the three Cinepax cinemas
   (`cinepax-packages-mall`, `cinepax-world-trade-center`, `cinepax-ocean-mall`; their
   `seat_path: /api/movies` is already there). PR → merge.
2. The next hourly `scrape-full` (or Run workflow) writes the status. Check:
   `https://moviespk-api.vercel.app/api/v1/cinemas/cinepax-packages-mall` shows
   `"seatsEnabled": true`, and a Cinepax cinema page shows "Seats available" or "Sold out"
   with "as of" on its showtimes. Universal and CineStar still say "Seat status not
   available".
3. Watch for a few days that "Sold out" only appears on genuinely full shows (compare one
   with the cinema's own booking page). A wrong "Sold out" is a false seat claim (§21): turn
   it off again (`seats_allowed: false`, merge); the next run resets every show to unknown.
4. Then tick P2-02 in `plan.md`.

### After GO: seat status for Universal and CineStar (Vista)

Owner decision 2026-12-05. Goal: the same **two states** as Cinepax ("Seats available" /
"Sold out"); exact counts are not needed.

1. **Passive marker watch (running since P2-02 is merged):** each hourly run checks the two
   Vista cinema pages for a seat marker on show links (an extra class, or a show drawn
   without a link). The first time a marker appears, an issue
   `[digest] seat marker seen: <cinema>: <marker>` opens. Compare one such show with the
   cinema's booking page and record the meaning in `docs/cinema-investigation/vista.md`. A
   marker can only ever say "Sold out"; a show without it is not proof of free seats.
2. **Data API check: done 2026-12-05** (owner asked for it before GO): service root and
   `$metadata` both 404 on both sites, so no public seat source (details in `vista.md`).
   Originally planned as: re-read both sites' terms (`/browsing/General/TermsAndConditions`),
   then make **one** request each to Vista's data service
   (`https://universalcinemas.com/WSVistaWebClient/OData.svc`,
   `https://cinestar.pk/WSVistaWebClient/OData.svc`) with the scraper's user agent, and
   record the answer (status, whether sessions carry a seats-available count) in
   `vista.md`. It qualifies only under plan §10.6 (counts per show, at most one request
   per cinema-day or per show, Allowed, terms permit automated reading). If it does, it is
   built like Cinepax's (two states, off until checked against the booking page).
3. Never the ticket-booking pages (`visSelectTickets.aspx` and beyond): reaching seats
   there starts an order and can hold real seats.

## GO decision

_Pending the watch week._ At the end: the watch log complete, every **Owner** row done, then
the owner records GO or NO-GO with the date in `docs/adr/0008-zero-cost-architecture.md`.

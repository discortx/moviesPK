# Cinema investigation (P0-08)

One document per adapter group. The desk audit is in [cinema-viability-audit.md](../cinema-viability-audit.md); these documents record the evidence for the venues being enabled. Config: [`scraper/config/cinemas.yml`](../../scraper/config/cinemas.yml) (each venue enabled once its adapter passed a clean live dry run, P2-01).

## Status

| Order | Venue | City | Adapter | Evidence | Coordinates | Terms re-read | Runner probe (P0-09) | Scope (P2-07) |
|---|---|---|---|---|---|---|---|---|
| 1 | Cinepax Packages Mall | Lahore | A [cinepax](cinepax.md) | 2026-11-25 | yes | done | reachable (2026-11-25) | Enabled (2026-11-28) |
| 2 | Cinepax World Trade Center | Islamabad | A | 2026-11-25 | yes | done | reachable (2026-11-25) | Enabled (2026-11-28) |
| 3 | Cinepax Ocean Mall | Karachi | A | 2026-11-25 | yes | done | reachable (2026-11-25) | Enabled (2026-11-28) |
| 4 | Universal Cinemas Emporium Mall | Lahore | B [vista](vista.md) | 2026-11-25 | yes | done | reachable (2026-11-25) | Enabled (2026-11-28) |
| 5 | CineStar Township | Lahore | B | 2026-11-25 | yes | done | reachable (2026-11-25) | Enabled (2026-11-28) |
| 6 | Cinepax Amanah Mall | Lahore | A [cinepax](cinepax.md) | 2026-11-25 (chain evidence; same site and paths) | yes (owner, 2026-12-05) | done (2026-12-05) | same host as 1–3 (scraped hourly) | Enabled (2026-12-05) |
| 7 | Cinepax Jinnah Park | Rawalpindi | A [cinepax](cinepax.md) | 2026-11-25 (chain evidence; same site and paths) | yes (owner, 2026-12-05) | done (2026-12-05) | same host as 1–3 (scraped hourly) | Enabled (2026-12-05) |
| 8 | Cinepax HotelOne | Faisalabad | A [cinepax](cinepax.md) | 2026-11-25 (chain evidence; same site and paths) | yes (owner, 2026-12-05) | done (2026-12-05) | same host as 1–3 (scraped hourly) | Enabled (2026-12-05) |
| 9 | Cinepax Boulevard Mall | Hyderabad | A [cinepax](cinepax.md) | 2026-11-25 (chain evidence; same site and paths) | yes (owner, 2026-12-05) | done (2026-12-05) | same host as 1–3 (scraped hourly) | Enabled (2026-12-05) |
| 10 | Cinepax Mall of Sialkot | Sialkot | A [cinepax](cinepax.md) | 2026-11-25 (chain evidence; same site and paths) | yes (owner, 2026-12-05) | done (2026-12-05) | same host as 1–3 (scraped hourly) | Enabled (2026-12-05) |
| 11 | Cinepax Nayyar Mall | Gujrat | A [cinepax](cinepax.md) | 2026-11-25 (chain evidence; same site and paths) | yes (owner, 2026-12-05) | done (2026-12-05) | same host as 1–3 (scraped hourly) | Enabled (2026-12-05) |
| 12 | Universal Cinemas The Grand Mall | Multan | B [vista](vista.md) | 2026-12-05 | yes (owner, corrected 2026-12-05; ~20 m from the cinema's pin) | done (2026-12-05) | same hosts as rows 1–5 (scraped hourly) | Enabled (2026-12-05) |
| 13 | CineStar Xinhua Mall | Lahore | B | 2026-12-05 | yes (owner; 53 m from the cinema's pin) | done (2026-12-05) | same hosts as rows 1–5 (scraped hourly) | Enabled (2026-12-05) |
| 14 | CineStar DHA Raya | Lahore | B | 2026-12-05 | yes (owner; 87 m from the cinema's pin) | done (2026-12-05) | same hosts as rows 1–5 (scraped hourly) | Enabled (2026-12-05) |
| 15 | CineStar Xin Mall | Sargodha | B | 2026-12-05 | yes (owner; 18 m from the cinema's pin) | done (2026-12-05) | same hosts as rows 1–5 (scraped hourly) | Enabled (2026-12-05) |
| 16 | Cinepax Kings Mall | Gujranwala (new city) | A [cinepax](cinepax.md) | 2026-11-25 (chain evidence) | yes (owner) | done (2026-12-05) | same hosts as rows 1–5 (scraped hourly) | Enabled (2026-12-05) |
| 17 | The Arena Bahria Town | Islamabad | C [schedules](schedules.md) | 2026-12-05 | yes (owner, 2026-12-05) | no terms page | live capture 2026-12-05 (from home) | Enabled (2026-12-05) |
| 18 | The Arena Bahria Orchard | Lahore | C [schedules](schedules.md) | 2026-12-05 | yes (owner, 2026-12-05) | no terms page | live capture 2026-12-05 (from home) | Enabled (2026-12-05) |
| 19 | The Arena Bahria Town Tower | Karachi | C [schedules](schedules.md) | 2026-12-05 | yes (owner, 2026-12-05) | no terms page | live capture 2026-12-05 (from home) | Enabled (2026-12-05) |
| 20 | CineGold Plex Bahria Town | Islamabad | C [schedules](schedules.md) | 2026-12-05 | yes (owner, 2026-12-05) | no terms page | live capture 2026-12-05 (from home) | Enabled (2026-12-05) |
| 21 | CineGold Plex Bahria Town | Lahore | C [schedules](schedules.md) | 2026-12-05 | yes (owner, 2026-12-05) | no terms page | live capture 2026-12-05 (from home) | Enabled (2026-12-05) |
| 22 | CineGold Plex Bahria Town | Karachi | C [schedules](schedules.md) | 2026-12-05 | yes (owner, 2026-12-05) | no terms page | live capture 2026-12-05 (from home) | Enabled (2026-12-05) |
| 23 | Nueplex Cinemas DHA | Karachi | D [nueplex](nueplex.md) | 2026-12-05 | yes (owner, 2026-12-05) | done (2026-12-05) | live capture 2026-12-05 (from home) | Disabled until the GitHub dry run |
| 24 | Nueplex Cinemas Askari IV | Karachi | D [nueplex](nueplex.md) | 2026-12-05 | yes (owner, 2026-12-05) | done (2026-12-05) | live capture 2026-12-05 (from home) | Disabled until the GitHub dry run |

**First adapter:** A (Cinepax JSON): three venues, three cities, simplest source.

**Added 2026-12-05 (owner, before the P4-06 GO):** six Cinepax branches (rows 6–11): cities and addresses from Cinepax's own cinema list, coordinates from the owner (Google Maps), fixtures and offline dry runs clean, seat status on. Later the same day (rows 12–16): four Vista branches (Universal The Grand Mall, CineStar Xinhua Mall, DHA Raya, Xin Mall) with fresh evidence per branch, and Cinepax Kings Mall with Gujranwala added as a city (approximate centre 32.1617, 74.1883).

**Enabled (scraped hourly):** Cinepax Packages Mall (P1-13); Cinepax World Trade Center, Cinepax Ocean Mall, Universal Cinemas Emporium Mall and CineStar Township (P2-01, 2026-11-28). All five are enabled.

**Scope (P2-07, 2026-11-28):** every venue is Enabled or Dropped with a recorded reason. None is Dropped: none has been blocked. A venue still blocked after 3 polite runs is dropped (runbook "Blocked site"); never a proxy, VPS or IP rotation.

**Reachable count: 5 of 5** (P0-09, 2026-11-25). Minimum of 5 met → G0 cinema criterion satisfied.

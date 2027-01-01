# Figma redesign: build plan

Source: the Figma code prototype "MoviesPK" (file `mOlAlritk3dpXXsRnSxovQ`, node `6:3`), audited on
2026-12-09. The prototype is a reference for look and layout. It is not code to copy: its
data, routes and some features do not match the real site.

## Decisions already made (owner, 2026-12-09)

- **Navigation:** a visible nav, not the collapsed "MoviesPK ⌄" capsule. After PR 2 the owner
  chose a floating capsule that stays on screen and never collapses, with the old capsule's
  search that grows out of a Search pill (PR 2b).
- **No logo yet.** The owner adds it later. Keep the wordmark as `SITE_NAME` text in one component,
  with room for a logo beside it.
- **Steel grey only.** No red from the logo concepts.
- **No Showtimes page.** The city-wide showtimes list stays deferred (except the short list on city
  pages, `design.md` M32). The menu is Movies, Cinemas,
  Near me.
- **No ratings.** No ★ score anywhere. `rating.tmdbScore` is never filled, and many local films
  have too few TMDB votes for a score to mean anything.
- **Genre as filter chips above the grid,** not in the nav. Chips list only the genres playing that
  day in the chosen city, with counts. They replace the "Browse by genre" tiles.
- **Dark theme only.** The prototype's light mode is dropped.
- **Deferred features stay out:** Coming soon (built on 2027-01-01, design.md M34), city-wide sessions, Find a showtime, disabling empty
  days, a real area field.

## What we take from the design

- the large, tight hero type;
- the location bar ("Find movies playing near you", with the city and "Use my location");
- the section heading pattern (heading, one line of text, "View all" link on the right);
- cleaner movie cards and cinema cards, and showtime rows with a poster, info and time chips;
- the "page shell" header (small label, large title, one line of text) for the inner pages;
- freshness notices, empty and error states, and skeletons in the prototype's style;
- the mobile bottom tab bar and the mobile filter drawer;
- the 3-column footer.

## What we fix compared with the design

- **Text size:** at least 12px everywhere, and 16px for body text. The prototype goes down to 8px.
- **Time chips are booking links** (they already are on the site: `ShowtimeChip`). Status text
  is readable, with the existing seat colours.
- **One main hero button,** "Showtimes", to that movie's times in the city ("Details" stays as
  the quieter second). The counter and the 7-second slideshow came back with the owner's answer
  to question 4 below.
- **The first row of posters shows on the first screen** at 1280×800 and on a phone.
- **No "Now showing" badge on every card,** and no "curated" wording.
- **No monogram blocks** on cinema cards.
- **Uppercase tracked labels** are used once or twice, not on every section.
- **Motion** animates transform and opacity only (the existing `--motion-*` tokens). No width
  animation.
- **Accessibility:** labelled links and groups, focus kept inside the drawer, and the axe check
  in e2e stays green.
- **The late-evening rollover** ("No more shows today, showing tomorrow") is kept on every page
  that has it.

## Answers to the open questions (owner, 2026-12-09)

1. **Hero image: TMDB backdrops.** PR 0 makes the scraper store the TMDB backdrop and serves it
   through the image proxy. A movie without one falls back to the blurred-poster look.
2. **Font: Manrope,** self-hosted with `next/font` (PR 1).
3. **"More to discover" rail: dropped** (PR 3).
4. **Hero: 5 movies, changing every 7 seconds** (owner's choice; the design showed 1). The
   slideshow:
   - has no Pause/Play button (owner, 2026-12-10: removed in favour of Previous/Next at the
     screen's edges). WCAG 2.2.2 asks for a way to pause; the holds below stand in for it;
   - pauses while the pointer is over it or keyboard focus is inside it, and while the tab is
     hidden;
   - does not auto-advance for people who prefer reduced motion;
   - lets people move between slides by hand (previous/next and swipe);
   - only the first slide's image loads eagerly; the other four load after the page.
   The design's "01 — 05" counter is kept because the slides are real.

## PR order

Each PR: vitest, Playwright (including axe), Lighthouse within the existing budgets, and
screenshots at 1280 desktop and 390 phone for review before merge. The owner commits, pushes and
merges.

| PR | Scope | Main files |
|---|---|---|
| 0 | Scraper and API: store the TMDB backdrop path, serve it through the image proxy | `scraper/.../services/tmdb.py`, contract, `api` serializer, `web/src/lib/images.ts` |
| 1 | **Foundations:** font, type scale with 12px floor, radii, button, chip and card styles, label style; tokens keep the current steel values (already contrast-checked) | `globals.css`, `layout.tsx` |
| 2 | **Header, nav, footer:** visible top bar (wordmark, Movies, Cinemas, Near me, search, city picker); keep the "/" shortcut, local search with API fallback, and the type-ahead buffer; mobile top bar (wordmark, search, city) and bottom tab bar; 3-column footer | `SiteHeader.tsx`, `SiteNav.tsx`, `SiteFooter.tsx` |
| 2b | **Capsule nav:** the PR 2 nav as a floating, fixed capsule (centred from 900px, edge to edge with an 8px gap on phones) and a capsule tab bar; search widens the "Search /" pill into the field and the capsule grows from both sides, pushing the tabs out (on phones the field grows over the whole capsule); 0.5px search border | `SiteNav.tsx`, `globals.css` |
| 2c | **All cities by default:** `city` optional on `/movies` and `/movies/:slug/showtimes`; `/` shows every city; the city picker's first option is "All cities" (forgets the saved city); cinemas and a movie's showtimes grouped by city; movie cards carry the page's `?city=` | `api/src/routes/movies.ts`, `LocationProvider.tsx`, `SiteNav.tsx`, `CityView.tsx`, `CityCinemas.tsx`, `MovieShowtimes.tsx` |
| 3 | **City page:** a 5-movie hero slideshow on TMDB backdrops (7 s; full-bleed, from the top of the page behind the nav, with the location bar overlapping its faded foot; Previous/Next at the screen's edges from 1024px; no Pause button (owner's request); holds on hover, focus and a hidden tab, no autoplay with reduced motion, swipe, "01 — 05" counter; the poster look when a backdrop is missing or fails); the location bar heads the page (h1, "Showtimes updated"; its city button and "Use my location" were dropped on 2026-12-12 so the city is chosen only in the nav, and the saved-city note became the bar's one link, "Show Lahore, your saved city", shown only off that city); the hero and the bar are server-rendered outside the programme's Suspense boundary, so the LCP stays at first paint (the hero shows the server's day, not the date tabs'); sort and the other filters sit beside the day pills, the genre chips (with counts, replacing the Genre select and the "Browse by genre" tiles) wrap on a row of their own from 1024px, and the movie count with the midnight note goes under them; the page and footer are capped at 1536px (was 1280px), with 6 grid columns from 1536px; the grid lists every movie; "More to discover" dropped (`CityExtras.tsx` removed); cinema cards with View cinema and Directions; no score on movie cards; rollover note kept. First poster row starts at 731px at 1280×800 and 662px at 390×844. Follow-ups (2026-12-10): full-bleed hero with the arrows at the screen's edges and no Pause (#234); w1920 backdrops from TMDB's original, in the srcset only when stored wider than 1280 (#235); the hero grows to `clamp(420px, 52vh, 640px)` from 1024px (#236); films whose backdrop is under 1600px wide go after those with a sharp one and after those with none, so a soft backdrop is never shown while there is another candidate (#238); on screens under 640px, a w640 phone copy at quality 65 through a `<picture>` source, because the backdrop is the page's LCP image (audit F-007, 2026-12-12) | `CityView.tsx`, `CityMovies.tsx`, `Hero.tsx`, `features/movies/hero.ts`, `LocationBar.tsx` (was `ChangeCity.tsx`), `MovieCard.tsx`, `MovieGrid.tsx`, `CityCinemas.tsx`, `SiteFooter.tsx`, `globals.css` |
| 4 | **Movie page:** a full-width detail header up behind the nav (poster, title, facts, genre tags, synopsis, Showtimes button) over the TMDB backdrop when it is 1280px or wider (1600px until 2027-01-01; then the high-priority image; owner, 2026-12-11), else a blurred copy of the poster (the same file through the same srcset and sizes, so no extra request); a backdrop that fails leaves the plain surface; the showtimes heading with one line of text and the city picker on the right; day tabs with the day's name over its date (on every page that has them; Today and Tomorrow keep those words as their names); the booking reminder as a quiet notice; one card per cinema, its details on the left and the time chips on the right from 1024px; time chips on a raised fill with a 52px height, seat rules unchanged (dot on the chip, words in the seat line); "Also showing" as chips with "All N movies" in the heading row. No eyebrow (the page is ISR, so it cannot know the visitor's city) | `movies/[slug]/page.tsx`, `MovieShowtimes.tsx`, `CinemaShowtimeList.tsx`, `ShowtimeChip.tsx`, `DateTabs.tsx` |
| 5 | **Cinema page:** a full-width header up behind the nav on a quiet steel band (no monogram, no picture): "Cinema in {city}", the name, the address with a pin, "Showtimes updated", the stale note, and Directions (main), Cinema website and the phone (when known) on the right from 1024px; the programme under a section heading with one line of text; one card per movie with its poster (12 at most, w185), title, certification, runtime and genre, and the time chips beside them from 1024px (cards past the poster limit keep the column, so they line up); Near me keeps its plain rows until PR 6 | `cinemas/[id]/page.tsx`, `CinemaShowtimes.tsx`, `CinemaProgramme.tsx` |
| 6 | **Remaining pages:** one "page shell" for Near me, Search, Status, About, Privacy and the 404 and error pages (`PageHeader`: a small label, a large uppercase title, one line of text, in the site's 1536px column). About and Privacy put their sections in two columns from 1024px (About's cities list across the full width); Status's table sits in a rounded surface that scrolls sideways on a phone; Search has one large field with the button inside it, and movies and cinemas side by side from 1024px; Near me has its controls in a panel (the privacy line beside "Use my location"), cities as chips, and the nearest cinemas as cards with a distance pill and a "Today's showtimes" toggle, two columns from 1024px; the 404 and error pages use the same header with the standard buttons. The error pages take the name from `SITE_NAME` | `PageHeader.tsx`, `NearMe.tsx`, `SearchPage.tsx`, `status/`, `about/`, `privacy/`, `not-found.tsx`, `error.tsx`, `global-error.tsx` |

## Data the design shows, and what is real

| In the design | On the site | Plan |
|---|---|---|
| Genres | Real (TMDB and Cinepax) | Genre chips |
| ★ rating | Never filled | Dropped |
| Seat status per time | Real where the cinema gives it (`SeatLine`) | Keep, readable size |
| Formats (IMAX, 3D) | Real per showtime (`formats`) | Show on cards and rows |
| Cinema facilities (Recliner, Gold) | Not collected | Dropped |
| "18 screenings today" | Can be counted from showtimes | Optional on cinema cards |
| Distance | Only after "Use my location" | Show only when known |
| Booking | Links to the cinema's own page | Time chips stay links |

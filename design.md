# Cinema Ki Wadi — UI/UX design specification

| | |
|---|---|
| Product | Cinema Ki Wadi (formerly MoviesPK), `https://cinema.wadi.pk` |
| Status | Specification for implementation. Nothing in it is built yet unless the "Live today" column of §0.4 says so. |
| Date | 2026-12-14; §0.6 added 2026-12-15 |
| Audience | Frontend engineers working in `web/` |
| Replaces | `ui.md` (revision 3; owner's local, gitignored file) as the design spec for new UI work. `docs/design/figma-redesign-plan.md` stays the record of the Figma rollout; where the two disagree, this file wins for future work. |

---

## 0. How to read this document

### 0.1 Sources and precedence

1. Owner decisions: plan.md §3.3 (OD1–OD13), the decisions recorded in `docs/design/figma-redesign-plan.md`, the single dark theme decision (2026-12-07), and the **homepage and location correction of 2026-12-14** (§0.3), the 2026-12-14 restyle (§0.5) and the **minimal pass of 2026-12-15** (§0.6), which wins over everything else in this file.
2. `plan.md` v2.2 (§9.3 frontend, §10.6 seats, §11.3.4 image budget, §12.4 privacy), then `architecture.md` v1.2 and `project_statement.md`.
3. The competitor research report "Cinema Ki Wadi — Competitor Website Research & Evidence-Based UI/UX Redesign" (inspection date 2026-12-14), which proposes the **Midnight Projector** direction.
4. Design judgement, marked **[Rec]**.

The research report's observations are **reported by that report**; they were not re-inspected for this spec. The report itself says it captured DOM text only: no screenshots, no viewport rendering.

### 0.2 Evidence labels

Each significant decision carries one label:

| Label | Meaning |
|---|---|
| **[Req]** | A project requirement or owner decision (source given). |
| **[Obs]** | Supported by a competitor pattern **as reported** in the research report (site named). |
| **[Rec]** | A design recommendation made in this spec. |
| **[Asm]** | An assumption that still needs checking (listed again in §M). |

### 0.3 The 2026-12-14 correction (binding)

The correction overrides plan.md §9.3 ("Location prompt, now showing in the default city (Lahore)"), plan Q2, architecture A7, and the research report §10.1:

- `/` shows **All cities** by default. No city is pre-selected; no location is required; no permission prompt on load.
- One city selector, in one place (the nav). No second selector, no repeated location prompts, no city name repeated where the page context already says it.
- **Use my location** is optional, only on an explicit click; denial or timeout leaves the user where they were, with manual city choice available.
- Coordinates never leave the browser. Distances are labelled as approximate straight-line distance.

### 0.4 What this spec changes compared with the live site

Most of the spec describes the site as it is (the Figma redesign PRs #225–#228, #234–#238, #273–#275 and PR 6). The differences, so engineers know what is new work:

| # | Change | Live today | Reason |
|---|---|---|---|
| Δ1 | Add a "Skip to main content" link as the first focusable element | Missing | **[Obs]** Max; **[Req]** plan §9.3 keyboard navigation |
| Δ2 | Remove the movie page's own `CityPicker` (city select plus a second "Use my location") | Present in `MovieShowtimes.tsx` | §0.3: one selector |
| Δ3 | Remove "Sort by distance" (which prompts for location) from the cinemas section; sort by distance automatically when a location is already known | Button prompts for location | §0.3: no repeated prompts |
| Δ4 | Near me's "Choose a city" opens the nav's city menu instead of a second city list on the page | Own chip list | §0.3 |
| Δ5 | Choosing a city in the nav on `/movies/[slug]`, `/search` and `/near-me` changes that page's scope in place, without leaving the page | Always navigates to `/{city}` | One selector must serve every page (§G.2) |
| Δ6 | Drop the city name from section headings and cards where the page already names it ("Cinemas in Lahore" becomes "Cinemas") | Repeated | §0.3 |
| Δ7 | `fetchpriority="high"` only on the movie-detail hero poster | Also on the city hero's first backdrop, the first grid poster (when there is no hero) and the movie backdrop | **[Req]** plan §11.3.4 and the brief. Must be measured: see §M, U3 |
| Δ8 | Freshness wording: "Latest update 7:08 PM PKT" (page), "Showtimes as of 7:08 PM PKT" (one cinema), "Seat info as of 1:00 PM PKT" (seats) | "Showtimes updated …" | **[Req]** brief: "as of" timestamps; page level is a maximum, so it says "Latest" (§K.4) |
| Δ9 | `filling` label "Few seats left" | "Filling fast" | **[Rec]** We measure share of seats left, not speed (plan §10.6) |
| Δ10 | Shows from 00:00 to 04:59 PKT carry "Fri night" (the previous day's name) on the chip | Page note only | **[Obs]** CUE Cinemas ".Friday Night"; **[Rec]** |
| Δ11 | The external-link arrow on bookable time chips is always visible (muted) | Hover or focus only | **[Rec]** Touch users never hover |
| Δ12 | Filter chips at least 44px tall | 40px | **[Rec]** One touch-target rule for every control |
| Δ13 | Nav capsule fill at 92% opacity, not 82% | 82% | Measured: muted text over a white backdrop at 82% is 3.34:1 (§B.1.3) |
| Δ14 | Remove the unused `--accent` token; add a `--raised` role for the time-chip fill | `--accent` defined, unused; chips use the raw `--steel-graphite` | §C: one token per purpose |
| Δ15 | Page and footer side padding 16 / 24 / 32px (phone / 640 / 1024) | 16px everywhere | **[Rec]** At 1440px the content sits 16px from the window edge |
| Δ16 | `/status` adds a "Seat info" column (Yes / No) | Absent | **[Obs]** Showtimes.pk, JustWatch freshness transparency; **[Rec]** |
| Δ17 | Home h1 "Now showing" with "At {N} cinemas in {M} cities · Latest update …"; city h1 "Now showing in Lahore" with "At {N} cinemas · …" | "Now showing in all cities" / "…in Lahore" plus "Showtimes updated …" | §0.3: the nav already says "All cities"; counts tell the visitor something new |


### 0.5 The 2026-12-14 restyle (owner, binding; supersedes steel and capsule)

After seeing the first implementation, the owner rejected the steel look and gave two reference screenshots of a streaming site: a full-width top bar whose current tab is a filled pill, and a rounded hero card with the title at bottom left, a "•" meta line and pill buttons. The site now follows that direction, without copying that site's identity (no red, no logo imitation, no "Play" wording). Where this section and the rest of the document disagree, this section wins; "steel grey only", "capsule nav" and "uppercase display titles" below are superseded.

| Area | Now | Was |
|---|---|---|
| Neutrals | Night (navy) palette: page `#0B1220` with a `#14223B` glow at the top fading out over 640px; surface `#16223A`; raised `#1E2C48`; current pill `#263552`; border `#2E3D5C` (decorative); text `#F3F5F9`, link `#D5DCE8`, muted and control `#A3AFC4`. Status colours unchanged; seat tints recomputed (`#1B3541`, `#2D3238`, `#2D2A40`). Measured: foreground 17.15 / 14.53, muted 8.46 / 7.16, link 13.58 / 11.50 on page / surface; seat text at least 5.01:1 on its tint. `theme-color` `#0B1220`. | Steel greys |
| Nav | Full-width bar (64px) that stays at the top, translucent page colour with blur. Name and tabs at left, the current tab a filled pill; Search pill, city and More at right. From 900px search opens in the pill's place and grows leftwards; nothing else moves. Under 900px a tab bar along the screen's bottom edge. | Floating centred capsule; search widened it from both sides |
| Hero (home and city pages) | A rounded card (20px phone, 24px from 640px) in the page column. Backdrop fills it, the shade runs from the left and bottom. Mixed-case title, the certificate as a small tag, then runtime and two genres split by "•", a 2-line synopsis from 640px, a white "Showtimes" pill and a translucent "Details" pill (with icons), the counter and arrows at the card's bottom right. | Edge-to-edge band up behind the nav, uppercase title, arrows at the screen edges |
| Location heading | Plain h1 and update line under the hero, no box and no pin icon. | Bordered card with a pin icon |
| Seat status | **Off for the whole site** (owner, 2026-12-14): `SEATS_ENABLED = false` in `web/src/lib/site.ts`. No seat line under a cinema (not even "Seat status not available"), no dot, "Few seats left" or "Sold out" on a chip, no seat words in a chip's accessible name, and no seat paragraph on /about. The API and data are untouched; the seat rules in this document (§F.9, §F.11, §K.4) apply again when the switch is turned on. Δ9 and Δ16 wait on it. | Seat line per cinema |
| Image priority (Δ7 withdrawn) | Measured 2026-12-14 (docs/performance.md §5): moving `fetchpriority="high"` to the movie poster only made LCP 0.26–0.96 s slower on `/` and the movie page. Each page keeps high priority on its real LCP image (hero first backdrop; movie backdrop, else poster; first grid poster when there is no hero). Plan §11.3.4's wording needs the owner's amendment. The hero fetches only the next slide's image after load, and its `sizes` is the card's width. | Δ7: high priority only on the movie poster |
| Shape and type | Buttons and filter chips are pills. Page and hero titles are mixed case. `.eyebrow` labels are sentence case at 14px. Card radius 16px, poster radius 8px. | Buttons 8px radius, uppercase titles and labels |

### 0.6 The minimal pass (owner, 2026-12-15; binding; supersedes §0.5 and everything below where they disagree)

The owner said the site had "too much content and too many buttons" and asked for it to be minimal with the best user experience, reopening earlier decisions where needed. The live site was counted on 2026-12-15: about 125 controls on `/` and 116 on `/lahore`. The direction comes from a competitor study (TCL Chinese Theatre, Stella, BFI Southbank, New Beverly, Film Forum, Pathé Tuschinski, Le Grand Rex, Traumpalast, Busan Cinema Center, Odeon Luxe; IMDb, Letterboxd, Rotten Tomatoes, TMDB, Metacritic, JustWatch, KinoPoisk; Fandango, BookMyShow; NN/g, Baymard, Laws of UX). It ships in five PRs; the "Done in" column says which.

**Rules for every page:**

1. **One primary button per screen.** Everything else is a text link or a whole-row link. [Obs] New Beverly (one featured screening, one button); RT and IMDb as the anti-pattern.
2. **Never cut from the booking path:** cinema name, area, time, variant (format and language), hall when known, and the external-link marker. Nobody should have to guess what a click opens. [Obs] JustWatch offer rows; KinoPoisk 2015 as the anti-pattern.
3. **No line that is shown whatever the data says** (the midnight line, "All times are PKT"). Notices appear only when they apply: stale data, an empty day, no matches.
4. **Freshness once per page.**
5. Kept: dark navy only, seats off (§0.5), no ratings, one city selector in the nav, location only on a click, 44px touch targets, §I accessibility.

**Changes, page by page:**

| # | Area | Now | Was | Done in |
|---|---|---|---|---|
| M1 | Nav | Tabs **Movies, Cinemas**; Search pill; city. Phone tab bar: Movies, Cinemas, Search. **No More menu, no Near me tab.** Cinemas goes to `/cinemas` (`?city=` when a city is chosen). | Movies, Cinemas (`#cinemas` anchor), Near me; More (About, Privacy, Status, Contact) | PR 1 |
| M2 | Footer | Three flat lines of spaced links: the cities (crawlable), then About, Privacy, Status, Contact, then the TMDB logo and notice. No `<details>`, no Browse group, no booking reminder. | Three collapsible groups (20 links), duplicate of the nav and More | PR 1 |
| M3 | `/cinemas` | New page for browsing **and** near me: one link row per cinema (name, area, movie count for the chosen day: "8 movies · today", "5 movies · Wed 16", "No shows listed · Wed 16"); the shared day strip; all cities grouped by city, one city A–Z; nearest first with the distance once this browser has the visitor's own location (GPS). No View cinema or Directions buttons. | Cinemas section on `/` and `/{city}` with two buttons per card; a separate `/near-me` | PR 1 |
| M4 | `/near-me` | **308** to `/cinemas?near=1`. There, with no saved location, "Use my location" takes focus after load; nothing asks for location until it is clicked. With a saved location it is used at once, with "Nearest first, from your location. Change", and focus does not move. A plain visit to `/cinemas` never moves focus. | Its own page | PR 1 |
| M5 | Home and city hero (**superseded by M22**; the pick's order still holds) | One static featured movie, the whole card a link, one "Showtimes" pill. It follows the selected **date and city**: today counts only shows still to come; a later date, all its shows. The pick is the movie at the most cinemas with an eligible show in that scope; ties go to the earliest next show, then title A–Z; no eligible movie, no hero. The tie-break reads `nextStartsAt` from `/api/v1/movies`. The card spans the screen less the page gutters, with no maximum width, and on a phone (under 640px, where it is portrait) shows the movie's poster instead of the wide backdrop (owner, 2026-12-16). The card alone fills the first screen on every device, keeping its rounded corners and shadow (owner, 2026-12-16): the visible height less the top bar (and the phone tab bar), its 8px top margin and a 16px gap under it. The heading, day strip and genre row start below the fold. A movie without a backdrop shows, from 1024px, its poster on the left over a blurred copy of it, the text beside the poster (owner, 2026-12-17; it was on the right). This replaces the rule that the first poster row starts within the first screen (§ performance budget). | 5 auto-advancing slides, Details button, counter, arrows, progress line, "Featured today" | PR 3 |
| M6 | `/movies` toolbar | Row 1: the day strip. Row 2: the active filters as removable chips with Clear all (only when set; they wrap), and one **Filters** button at the row's end with the number set. No genre buttons on the page (owner, 2027-01-01; it had All and the day's 3 biggest genres). **The filter card** (owner, 2027-01-01): Genre, Language and Format as pills, **several can be on in each**: a movie matches a group when it has any of the chosen values, and must match every group (`?genre=comedy,horror&lang=ur`). Each pill has its number of movies, given the other groups' choices; one with none is dimmed and does nothing. Sort is one bar with one choice. The foot has Clear all and "Show N movies", which closes the card; so do the cross and Escape. Choices are drawn at once, before the address changes (`useUrlQuery`'s `latest`). **Motion:** a pill's fill grows in, its tick is drawn and its words step aside in the room kept for the tick, so no pill changes size or moves its neighbours; Sort's fill slides to the order picked (`useGlide`); the chips on the page grow in, and slide to their new places when one goes (`usePillMotion`). No motion with reduced motion. The card fades in place. No "N movies" line, no midnight line. | 13 genre chips with counts, Sort/Language/Format selects, status and midnight lines; then the 3 top genres on the toolbar and one choice per group | PR 3; filter card PR |
| M7 | Day strip (every page with one) | The range is today to today + 14 (owner, 2026-12-16; it was today + 7). The strip shows only Today and Tomorrow (owner, 2026-12-17, for a minimal look; it was the first week), then a calendar icon button ("More dates"; it replaced the "Choose date" text button). It opens a dialog, "Choose a date", with every date in the 15-day range, Today and Tomorrow included, empty ones marked "no shows listed yet" (two to a row on a phone); the dialog grows out of the icon and shrinks back into it, like the Filters sheet (`useMorphDialog`). Picking a date closes it; a later day chosen there joins the strip, pressed. An empty date shows the empty state with "Back to today". This replaces the owner's 2026-12-06 rule of keeping every day enabled. The dates with shows come from `GET /api/v1/days`; while it is unavailable, the strip shows the whole first week and "Choose date" lists every date without marks. | Today + 7 days, all enabled | PR 3 (home, city, `/cinemas`); movie and cinema pages in PR 4 and PR 5 |
| M8 | Movie card | Poster, title, one muted line ("Drama · 7 cinemas"); an optional "New" flag. | Runtime/genre, "At N cinemas", certificate and 3D badges | PR 3 |
| M9 | Home and city cinemas | One link: "All {N} cinemas →" to `/cinemas`. | The whole cinemas section | PR 3 |
| M10 | Movie header | Poster, title, one facts line (runtime · language · genres · certificate · year), synopsis cut to 2 lines with "More", trailer as a text link. | Genre tags, "Showing today at N cinemas in [city links]", "Showtimes ↓" button | PR 4 |
| M11 | Showtimes (movie and cinema pages) | Right after the header: h2 with the scope, the day strip, then one note line "Times from each cinema's website · as of 7:08 PM PKT · confirm when you book". Times grouped by variant inside each cinema: one variant, its label once; several, one labelled line each; the same time in two variants is two chips on two lines. No Language or Time-of-day selects. Each cinema row: name (link), area, chips; stale data a short "(times may be old)" flag; "Show all N cinemas" after 8. | Booking note, "By cinema…PKT" line and freshness as separate lines; dropdown filters; Directions per cinema | PR 4 (movie page; the cinema page's chips are grouped by variant too); PR 5 (the rest of the cinema page) |
| M12 | Time chip | Large tabular time on the raised fill, ↗ always (Δ11), the whole chip the link (`bookingUrl`, new tab, `noopener noreferrer`); "Fri night" (Δ10); the **hall** as a small muted second line only when known, never blank. The accessible name says everything ("7:15 PM, Hall 2, 3D, Urdu, Cinepax Packages Mall, opens the cinema's site"), the chip's own words first and in their order. No booking URL: plain text (a dashed outline, no fill), no ↗, no hover. Each chip carries `data-showtime-id`, so the e2e test matches it to the API's showtime and checks the link is exactly its `bookingUrl`. | Format and hall on every chip | PR 4 |
| M13 | "More movies" | A row of up to 12 poster cards (the grid's card), the scope's other movies on the day shown, most cinemas first, under "More movies in {city}" ("More movies showing" on All cities). One row that scrolls sideways and snaps, edge to edge; the posters load lazily. Replaces the link "All movies in {scope} →" (owner, 2026-12-17). | 8 title chips and a button; then one link | PR 4; row 2026-12-17 |
| M14 | Cinema header | **A ticket since 2026-12-19 (owner):** the same shape as the tickets on `/cinemas` (notches, tear-off line; `.ticket`, `.ticket-shape`), wider and roomier; the logo, name and address in the main part and, on the stub, Directions (primary), "Cinema website ↗" and the phone (the stub drops below the main part under 560px); not a link, so it does not lift or press. Before that, a rounded card with a shadow in the page column (owner, 2026-12-16): the chain's logo above the name (owner, 2026-12-16; used with the chains' permission; `web/public/logos/`, decorative, 56px tall, 44px on a phone; no cinema photos, by the owner's choice); name; Directions and Website under the address; no "Showtimes as of" line (the stale note still shows when times are old); one address line with the phone as an inline `tel:` link; **Directions** (primary) and "Website ↗" (text). | "Cinema in Lahore" kicker, three buttons, separate freshness and seat lines | PR 5 |
| M14b | Cinema programme cards (owner, 2026-12-16) | One card per movie, 2 per row from 1024px: a large poster rising above the card's top edge, the title, round format badges ("2D"), "Language: …", one facts line; behind them the movie's backdrop, faded, or without one its poster treated the same way (the same file, no extra request); at most **3 time pills** on the light fill (hall line and ↗ kept, M12). More than 3 shows: an **"All N showtimes"** footer bar opens a dialog with the same head and every pill; the card morphs into it and back (FLIP with the Web Animations API, 380ms `--motion-ease`, the card's slot kept, dim blurred backdrop, deep shadow; none with reduced motion; cardMorph.ts). One variant: no label over the pills (the head names it); several: a label per group. No star ratings. | The intro line, the midnight line, the "Cinema in {city}" kicker, the small thumbnail rows | PR 5 |
| M15 | Search page | The results page for the nav's search: one heading naming the query and the city ("Results for “the” in Lahore"), then every match (movies and cinemas, later days included). The nav's dropdown shows a few; Enter or "See all results" opens this page, with the dropdown's city as `?city=`. On this page the nav's box opens with the query in it. Filters chosen in the search (M33) come along as `&genre=&lang=&format=`: each is a chip that removes it, with Clear all, and only movies are listed. The search API does not say a movie's formats, so with a format on, only movies showing today or tomorrow can match. With no query (no JavaScript, or a typed URL): the heading "Search" and one plain GET form. The result count is for screen readers only; "Search is not available" stays visible. | Kicker, intro, the page's own search box, the "type at least 2 characters" hint and the visible status line | PR 5 (owner chose a results page over removing it, 2026-12-17) |
| M16 | Opening intro (owner, 2026-12-17) | About 1.9 s on the first load of a visit, once per browser tab (owner, 2026-12-19; on every full page load from 2026-12-17 until then): a refresh or a move between pages inside the site does not replay it, a new tab does. The name in a marquee frame, bulbs chasing, the letters flickering on and then shining gold, then an iris with a gold ring opens onto the page. Never with reduced motion, never for automated browsers (`navigator.webdriver`). **A tap or key press does not skip it** (owner). `aria-hidden`; the page renders underneath, so the hero backdrop stays the LCP element. Code: `web/src/components/Intro.tsx`, the "Intro" block in `globals.css`. | — | Loader PR |
| M17 | Entrances (owner, 2026-12-17) | After the intro, or at once when it does not play: the hero opens like a lens (clip and scale) while its image settles from a zoom; the title wipes up, the meta and synopsis rise, the Showtimes pill pops. Page titles wipe in from the left. Day and genre pills pop in one by one. Posters rise and tilt up in a diagonal wave (row + column). The cinema page's cards slide up and each poster lifts out with a slight turn; the movie page's poster flips in, its cinema cards slide up and their times cascade. Cinema-list and search rows slide in. Items of a long list that start below the screen play as they scroll in. Only transform, clip-path and opacity; never the opacity of the hero's or movie page's image (LCP). Played once per element; quicker after the first move to another page; none with reduced motion; without CSS animation the page is just there. Code: the "Entrances" block in `globals.css`, `useReveal.ts`, `EnterPace.tsx`. | — | Entrances PR |
| M18 | Poster flight and card hover (owner, 2026-12-17/18; the design preview's motion, on native View Transitions) | **Out:** opening a movie from a card runs a View Transition (React's `<ViewTransition>`; no library): the clicked card's poster frame and the movie page's poster share `movie-poster-{slug}` for the move (named on that card only: each card has a `place` (the grid, a row), a click notes the movie and the place, and only that card carries the name, so with several cards of a movie on a page the poster leaves from and comes back to the one the reader used), so the poster flies and grows from its slot to the movie page, above everything (560 ms, cubic-bezier(0.2, 0.85, 0.25, 1)). The other cards on screen step away from it: 36 px straight away, shrinking to 92% and fading, the nearer ones first (up to 120 ms later); the rest of the page fades out (260 ms) as the movie page fades in (420 ms) and plays its entrance (M20). **Back** from a movie page (or its Back button) plays it in reverse: the poster shrinks back into the card that was clicked (its row scrolled back as it was left) and the cards come back around it; `HistoryTransition.tsx` holds the browser's popstate from Next and moves Next to that URL just after, so React runs it as a View Transition; scroll restoration is manual, so the grid lands where it was left, and focus returns to that card. The cards' steps (`cardMotion.ts`) join React's transition by wrapping `document.startViewTransition`: right after a card click or a held Back, the cards on screen get transition names (CSSOM) and their snapshots are moved with the Web Animations API. **Hover** (mouse only): the poster lifts and grows a little, the image zooms, a gradient with runtime and language fades in over its foot (aria-hidden; the movie page has these for everyone); the hover line and lift stay out of the flight. Ways out: no View Transitions in the browser (the page simply changes), reduced motion (no motion at all), a browser-animated swipe back (`hasUAVisualTransition`), a modified click (new tab). The cinema page's movie cards fly the same way (place `cinema`, `CinemaProgramme.tsx`): the poster's frame is named, not the link around it, so the page's own entrance (the poster's lift with a turn) stays out of the flight's picture; the "All N showtimes" dialog's copy of the head is never named (a name is on the page once). A card that comes back around a flying poster does not also play its own entrance (`data-returned`, set by `cardMotion.ts`), since the two fade-ins would multiply. Back puts focus on a card's visible link (a cinema card's poster link is hidden from keyboards and readers). **A cinema's card is a shared element too** (owner, 2026-12-19; `CinemaFlight.tsx`, names `cinema-{surface|body|logo|name}-{id}`): the tickets on the home page and on `/cinemas` grow into the cinema page's header and Back shrinks them home. The card is four pieces: its surface (fill and border, a layer of its own: `.cinema-card-shape`, `.ticket-shape`; the header's is `.cinema-hero-shape`), which is stretched to the header's; its body (the text left over), whose old and new pictures keep their own size, pinned top left and clipped to the growing box, so no text is squashed; and the logo and the name, which fly on top. The cinema rows on a movie page and a search result's cinema (rows, not cards) fly only their name. Back from a cinema page is held for the morph like Back from a movie page (`HistoryTransition.tsx`) and returns focus to that cinema's link. A cinema is on a page once, so every card is named and the browser pairs the clicked one with the header; the name boxes hug their text (`fit-content`) so no empty width flies. A search result's movie thumbnail flies its poster like a grid card (place `search`). **Not shared, on purpose:** the featured movie (it opens the movie page scrolled to its showtimes, so the header it would fly into is off screen), the nav's search dropdown and the footer and status-page links (menus and plain text links, not cards). **The Filters sheet and the date calendar** already grow out of their buttons and shrink back (`useMorphDialog.ts`); a browser test (`view-transitions.spec.ts`) now holds that. Plain `<img>` posters, no extra image requests. Code: `MovieCard.tsx`, `cardMotion.ts`, `HistoryTransition.tsx`, `movies/[slug]/page.tsx`, globals.css. | — | View Transitions PR; cinematic hero PR |
| M19 | Home rows and `/movies` (owner, 2026-12-17; supersedes M1's Movies link, M6 on the home and city pages, and M9) | **`/movies`** (`?city=`, else the saved city, else all cities; the nav's city menu changes it in place; ISR, canonical `/movies`): the heading, the day strip, Filters and the poster grid, with no featured movie. Under today's full list, a row of posters "More movies on Thu, 31 Dec" has the movies that show tomorrow but not today (2026-12-30); it is left out once a day, city or filter is chosen. On "All cities" the posters past "Show more" are in the HTML, hidden, for search engines. The nav's **Movies** tab opens it and is marked there and on movie pages; the home and city pages mark no tab. A movie page ends with the "More movies" row (M13) rather than a link. **Home and city pages**: the featured movie; "Now showing in {city}" (the h1) as two fixed lines of posters with no arrows (3 to a line on a phone, 4 at 768px, 5 at 1024px, 6 from 1280px; at most 12, most cinemas first) and "See all movies →"; one row each for **In Urdu and Punjabi**, **Horror nights** and **Action**, slid by ‹ › arrows on wide screens and swiped on phones, each hidden on a day with no such movie; then up to 6 cinema tickets (owner, 2026-12-19: the same ticket as on `/cinemas`, `Ticket.tsx`: the chain's logo, no photos; name, area, and on the stub "N movies today" and "View showtimes"; the cinemas showing the most movies first, only those with shows; three to a line from 1280px, two from 768px, one on a phone, where the first 4 show) and "All {N} cinemas →". A movie in several rows flies (M18) from and back to whichever of its cards was clicked. These pages show today, or tomorrow once today has no shows left. Their poster budget in the image test is 24, not §11.3.4's 18 (the rows show more movies; in real data the count is at most the day's movies), pending the owner's OK. | The day strip, genres and Filters on the home and city pages; Movies opened the home or city page | `/movies` PR (#483); home rows PR |
| M20 | Movie page header (owner, 2026-12-18, from the design preview; supersedes M10's header and the one-primary-button rule for this header) | The picture (TMDB backdrop when sharp, else the blurred poster) runs full width from behind the nav down past the buttons, min(78svh, 760px) tall (62svh on a phone), fading into the page towards the left and the bottom with a light shade at the top. "← Back" sits at the top left (back a step after a move inside the site, else the home page). The poster is 300 px wide from 768 px, low on the left and bottom-aligned with the text; on a phone a 116 px poster sits beside the title and the rest runs full width. Beside it: the title (800, up to 4.5rem), the original title under it when it differs (kept at the owner's request), pills (certificate outlined, runtime, year, up to 3 genres, languages), the synopsis cut to 3 lines with "More", then **Showtimes** (white; to the showtimes), **Trailer** (glass, round play icon; only with a trailer; new tab) and **Share** (round glass; the share sheet, else it copies the link and says "Link copied"). No "Now showing" line. **Entrance:** the picture fades in (700 ms) while settling from 108% (1.4 s) and drifts down at about a quarter of the scroll (scroll-driven); Back rises at 60 ms, the title comes in word by word from 220 ms (45 ms apart), then the original title, the pills, the synopsis, the buttons and the showtimes rise 14 px (520 ms) at 380, 420, 500, 580 and 660 ms. Reduced motion: none of it. | — | Cinematic hero PR |
| M21 | Transparent top bar (owner, 2026-12-19) | At the very top of the page (scrollY ≤ 4px) the top bar has no surface and no blur: the page, or the movie page's backdrop, shows through it. Scrolling takes its surface and blur back with a 380 ms fade (none with reduced motion), and it fades out again at the top. It stays solid while the search is open (the results hang from it). The bottom tab bar on phones is unchanged. Code: `SiteNav.tsx` (`data-top`), globals.css (`.site-header`). | The bar always had its surface | nav PR |
| M22 | Notched home page, floating bar and olive footer (owner, 2026-12-23/24, from the notched hero prototype; supersedes M5, the featured movie and solid full-width bar in M21, and the footer's three lines) | **Hero** (`Hero.tsx`): one rounded picture card, `clamp(520px, 78svh, 760px)` tall (62svh, at least 420px, up to 760px wide), with page-coloured notches cut out of two corners from 761px: the nav's Search and city sit in the top right one, the movie's cinemas, formats and languages in the bottom left one. On the picture: the title, certificate, two genres and runtime as chips, and a "Next show" card with the movie's next real show (cinema, city, format) and "Showtimes". A slideshow of up to 4 movies, M5's order, 8 s each; the running progress line is the timer; it pauses under the pointer, with keyboard focus inside, off screen and with its Pause button, and never starts with reduced motion. Only the first picture is in the HTML (the LCP image); the next is fetched 5 s into a slide. The shows come from `movies/:slug/showtimes` for those movies, on the server, with the page's ISR; without them the card falls back to `nextStartsAt`, then to the number of cinemas. **Projector** (`HeroProjector.tsx`, `components/projector/`): decoration under the hero's end corner, three.js (MIT) in a worker, fetched only from 761px, after load, idle and the intro; a still picture with reduced motion, data saver, no WebGL or a slow device; never on phones. A movie change dims its light softly; it never blinks. **Headlines:** "All of Pakistan's showtimes, in one place" (a city page names the city) above the rows, "Find the screen closest to you" above the cinemas. **Rows:** as M19, each with an olive-edged button to all of its movies (`/movies?lang=ur,pa`, `?genre=…`); cards show genre and cinema count as chips, posters have 14px corners; tickets have an olive hairline round the stub. **Nav:** at the top of a page no surface; once the page has moved, on every page, a floating olive bar with the mark, tabs, Search and the city. The third tab says "Cinemas". Under 900px the bottom tab bar stays, so the bar there holds the mark, Search and the city. **Footer:** sandstone on olive: WADI and the site's name with one sentence, Browse, Cities, Company, the TMDB notice, then the Wadi strip in the same colours. | The single static hero that filled the first screen; the full-width solid bar; the plain footer lines | Notched home PR |
| M23 | One top bar on every page (owner, 2026-12-24; supersedes M22's bar at the top of a page) | From 761px, at the top of every page, the mark, name and tabs sit in one light pill (`--surface`, a 1px `--control` edge, 60px tall, `--page-x` from the top and side), with the round Search button and the city at the other end on the same line. Places and colours are the same on every page, so only the current tab's olive fill moves. On the home and city pages the pill sits in a second notch in the hero card's top left corner, matching the one round Search and the city; the two join while Search is open on a window under 1160px. The open field narrows (160–340px) so it never covers the tabs. The "Search" word and "/" hint are gone; "/" still opens it. The headings of `/movies` and `/cinemas` start at the same height. The bar scrolls away with the page and the floating olive bar (M22) follows at 88px. Phones as in M22. | Two bars: white on the hero's picture at home, olive on the page elsewhere, in different places | One nav bar PR |
| M24 | About page and Wadi (owner, 2026-12-24; rulebook GR-UI-8) | §E.8 rewritten: why the site exists, how it works in four steps, coverage, sources, common questions, contact, "Part of Wadi", and last "More from Wadi": one card per other launched Wadi site (`lib/wadi.ts`, from the rulebook's `arms/registry.csv`), `--surface` with a 1px olive edge, three across from 768px. The link text is the site's name only; the whole card is clickable, with an olive arrow in its corner. | "A personal, non-commercial project"; the "Using the data" section (the API itself is unchanged) | About page PR |
| M25 | Terms of use (owner, 2026-12-24; rulebook GR-UI-3, GR-PV-5) | `/terms`, a prose page like `/privacy`: it links the one set of Wadi terms and adds only what is particular to showtimes (they can change; tickets are bought from the cinema; names and posters belong to their owners; no bulk copying). "Terms" follows Privacy in the footer. | No terms link | Terms PR |
| M26 | Two languages: addresses (owner, 2026-12-24; rulebook GR-LN-1, GR-LN-2) | English keeps its plain addresses; Urdu is the same address after `/ur` (`/ur/movies`), sent by the server as `lang="ur-PK" dir="rtl"`. Links and moves use `components/LocaleLink` and `features/locale/navigation`, never Next's own, so a reader stays in their language. Every unknown address is a whole 404 page in its language. Live since the owner approved the wording (2026-12-24); `URDU_LIVE` in `web/src/lib/locale.ts` set to false takes Urdu off the public site again. Each page names its pair for search engines (`hreflang` `en-PK`, `ur-PK`, `x-default` = English), and the sitemap lists both. | English only | Urdu PR 1 |
| M27 | Two languages: the words (owner, 2026-12-24; rulebook GR-LN-1) | Every line the site writes is in `web/src/messages/` (`en.ts`, `ur.ts`; single pages in `pages.en.ts`, `pages.ur.ts`), as whole sentences with named slots. A line missing in Urdu fails the type check. The layout hands the page's own lines to the browser, so neither language is in the script. Movie and cinema names, addresses, synopses (with a short Urdu note), times, formats and the TMDB notice stay in English. The owner approved the Urdu in `docs/urdu-wording.md` (2026-12-24). | Text written in each component | Urdu PR 2 |
| M28 | Two languages: the look (owner, 2026-12-24; rulebook GR-LN-2, GR-LN-3) | Urdu pages read from the right with one stylesheet: rules say start and end, never left and right; `--dir`, `--start`, `--start-x`/`--end-x` cover what CSS has no word for, and Urdu-only rules sit in one section at the end of `globals.css`. Nastaliq for the big headlines (line height 2.1 or more), Naskh for everything else (1.85); both are our own files and only Urdu pages download them. No letter-spacing and no tight masks on Urdu. Turned round: nav, notches, tabs, arrows, rows, tickets, search, sheets, the projector and its light, the brush line. Not turned: logos, posters, play, clock, pin and external-link icons, phone numbers, times, the opening animation. Tests: `e2e/urdu-layout.spec.ts`, `test/movie-row.test.tsx`. | Left-to-right only | Urdu PR 3 |
| M29 | Two languages: the switch (owner, 2026-12-24; rulebook GR-LN-2) | `EN \| اردو` before the city button from 1000px, the current language filled; below that one button with the other language's name, so the bar stays on one line at 320px (the site's name on small screens: M31). Also a line in the footer. No flags, no menu. It is a real link to the same page with its city, day, filters and search words, and it loads the page anew, so the new language arrives whole; an inline script puts the reader back at the same block of the page before the first paint. It takes the old page's step in the history, so Back goes to the page before. The choice is saved in the cookie `wadi_lang` (one year, `.wadi.pk`); only someone opening the home address directly is taken to their language, and shared links keep theirs. The Privacy page says so. The switch exists only where the Urdu pages do (`URDU_LIVE`). | English only | Urdu PR 4 |
| M30 | Two languages: the change (owner, 2026-12-24) | Pressing the switch fades one language into the other in about half a second, though the page loads anew (the browser's cross-page View Transitions). The bar and the hero's picture hold still, the movie's poster glides to its place on the other side, and words fade out before the other language's fade in. The new page's own entrances do not play: the reader is already there. Only the switch does this, and nothing moves with reduced motion. A browser without support simply changes page. `globals.css` "Changing language", `LanguageScript.tsx`. | An instant change | Urdu |
| M31 | House Lights bar and whole hero card (owner, 2026-12-26, from the House Lights prototype; supersedes M21, M23, M22's bar and notches, M29's places for the switch, and the phone's bottom tab bar everywhere in this document) | **Bar** (`SiteNav.tsx`, `navMotion.ts`, globals.css "Site nav"): one olive capsule in the middle of the top edge, at most 912px wide, 64px tall (60px under 900px; under 360px the site's name takes two lines), the same on every page and always on screen. At the top of a page the screen's edge cuts off its upper corners; once the page has moved 32px it drops 12px and is a whole capsule, with a small bounce, and it lands again at 8px. **Beam:** a soft projector light on the current tab. It swings to the tab under the pointer or the keyboard focus and back, and takes the light of the hero's movie (a colour per first genre; elsewhere a warm lamp). A page with no tab has none. It never blinks. **Search** opens in the button's place, 270–380px wide, and pushes the name and tabs one way and the language and city the other while the bar grows to 1248px at most; under 1240px the site's name steps aside, under 1000px the language too. The rest as before. **Under 900px:** a menu button, the name and Search. Open, Search covers the whole bar: the menu button and the name fade, and the field is as large as the bar (owner, 2027-01-02). The menu slides out from behind the bar with Home, Movies, Cinemas, the language and the city, whose list opens in it in two columns. Without JavaScript the button is hidden and the three pages are one line under the bar. Only transforms and opacity move; with reduced motion everything is simply there. **Hero** (`Hero.tsx`): one whole card, no notches, `--page-x` below the bar, whole on the first screen (500–820px tall). At its foot the title, the certificate, two genres, the runtime and the number of cinemas as chips, the slideshow's lines (now level) and Pause; "Next show" at the other end, or on a phone below. The projector (M22) stays under the card. | A light pill and page-coloured notches cut out of the hero, a second olive bar on scroll, a tab bar along the bottom on phones; formats and languages in the hero | House Lights PR |
| M32 | Times on the city pages (owner, 2026-12-30; a narrow exception to the deferred city-wide showtimes list, and changes M19 and M22) | **City pages with several cinemas** (Lahore, Karachi, Islamabad): the tickets become a dated list, "Cinemas · Thu, 31 Dec" (`CinemaTimes.tsx`), of up to 6 cinemas, most movies first. Each has its name (the only link, 44px to press), its area, up to 3 movies (most coming shows first) with format and language, and up to 3 times each as plain text; the rest are "9 more" and "2 more movies". No chips, posters, halls or buttons. A show from midnight to 4:59 AM names its night. Started shows drop out by the visitor's clock. After midnight the dated list stays until the new day's movies have loaded, then the tickets take its place. A cinema whose times fail shows its number of movies; when all fail, the tickets show. The times come from `cinemas/:id/showtimes` on the server, so they are in the HTML: search engines cannot load `/api/`. **A city with one cinema** keeps its ticket. **Home** keeps 6 tickets, each city's biggest cinema before any city's second. **Themed rows** are also hidden when all their movies are among the first 6 of "Now showing", which every screen width shows. **Heading line:** "3 movies at 5 cinemas today · Updated 2:12 PM PKT". **Hero:** "Next show · Thu, 31 Dec" with its date, in the HTML. **Freshness:** `scripts/refresh_pages.py`, every 4th hourly scrape. | Tickets for one city's cinemas on home; no times on the city pages | City times PR |
| M33 | Filters in search (owner, 2027-01-01; replaces the same day's button that opened the filter card) | The nav's search field has a Filters button between the words and the ×, on every page and at every width, with the number of filters on. It unfolds a row of dropdowns at the top of the search panel: Genre, Language and Format, one open at a time (Genre first), each with the filter card's pills (M6), several of which can be on. Search stays open and the movies below follow each choice. **Words and filters narrow the list together**; typing folds the pills to make room. Filters alone list the movies of the day `/movies` opens on, in the city it will show, and end with "Show N movies", which opens `/movies` with them; with words the last line is "See all results" (M15). Enter goes to the same place. While a filter is on, cinemas are left out (a cinema has no genre) and up to 8 movies show. Each search starts with no filters, except on the results page, where it opens with that page's. Over the list: how many movies match, and Clear all. When nothing matches: a note and "Clear filters". The button is dimmed until the city's movies have loaded. Folds open over `--motion-base`. Under 560px the mark fades out while the field is open, which leaves room to type, and under 900px the hint is the shorter "Movie or cinema". Code: `SearchFilters.tsx`, `FilterPills.tsx`, `SiteNav.tsx`. | Filters only on `/movies`; a modal card that led away from search | Search filter dropdown PR |
| M34 | Coming soon (owner, 2027-01-01; ends the "Coming soon" deferral of §0.6 and adds a tab to M31's bar) | **Page** `/coming-soon`: every movie the chains have announced that has no showtimes yet, as far ahead as they announce. The next six weeks are poster cards under their date ("8 January", "Friday · 5 movies"), the heading over a full row in `/movies`' own grid; the rest is "Later", posters too, each with its date as the flag (owner, 2027-01-02). A card has the genre and languages, never cinemas: a chain announces for all its branches, and the same movie can have different dates, so **which chain and when is on the movie's own page only**. There, until showtimes exist, a panel takes their place: "In cinemas from 15 January", what happens next, and each chain with its date. **Nav:** a fourth tab, Coming soon, the last (owner, 2027-01-02), which makes M31's bar at most 1000px wide (1360px with Search open; from 900 to 999px the tabs fade out while it is open); under 900px, where tabs are in the menu, `/movies` and `/coming-soon` also have a "Now showing / Coming soon" switch under the heading. **Home page** (not the city pages): a row of the next ten with a poster, with the date as the flag. **Data:** Cinepax, Universal, CUE and Nueplex publish dated lists (CineStar's site is offline); the full run reads one list per chain into `upcoming` (architecture.md §6.1.6). A movie leaves the list with its first showtimes or when its last date passes, and one without a date is not listed. Posters are TMDB's, and only when TMDB's release date fits the announced one. A film TMDB has under another name gets an alias, and one it does not have may use a cinema's poster the owner approved (both in `aliases.yml`). Until then the card shows the movie's name set large, never the plain placeholder. Code: `coming-soon/page.tsx`, `features/soon/soon.ts`, `SoonCard.tsx`, `MoviesSwitch.tsx`, `AnnouncedDates.tsx`; API `comingSoon.ts`; scraper `pipeline/upcoming.py`. | Chains on the cards, and a filter by cinema (mockup v1); nothing at all (deferred) | Coming soon PR |

**SEO of `/cinemas`.** The page is ISR (300 s) like every listing page, so its HTML is one static document: all cities, today. `?city=`, `?date=` and `?near=1` are applied in the browser (`useUrlQuery`), and every `/cinemas?…` URL carries the canonical `/cinemas`. The sitemap lists `/cinemas` once. A per-city canonical or a separate `noindex` for `?near=1`, as first planned, would need the server to read the query, which makes the page dynamic and ends ISR (`cacheComponents` stays off, see `next.config.ts`). The canonical is what keeps the variants out of the index. City pages and cinema pages remain the indexable pages per city and per cinema.

**Acceptance.** Besides tests, lint and the real-backend route checks: a usability test with 5 people new to the site, run on the live site before PR 1 (baseline) and after PR 4 and PR 5. The tasks are: find a movie; find its showtimes in Lahore; find the nearest cinema; open a showtime's booking page; find a cinema's programme for tomorrow. Record taps, time, completion without help, and where people hesitate. Pass: the booking page is reached in at most 2 taps from the home page (poster, then time chip) by 4 of 5; every task is completed unaided by 4 of 5; no task is slower than the baseline. Results go in `docs/design/minimal-pass-usability.md`.

---

## A. Design overview

### A.1 Product and audience

Cinema Ki Wadi lists the movies playing at Pakistani cinemas it can read, with the showtimes those cinemas publish, and sends people to each cinema's own website to book. It is not a streaming service and does not sell tickets. **[Req]** plan §2.

People who use it:

- Someone in Lahore, Karachi or Islamabad deciding tonight's or this weekend's show, usually on a phone, on mobile data.
- Someone who already knows the movie and wants the nearest or most convenient showtime.
- Someone checking whether a cinema near them is showing anything at all.

They use English interface text, read times in 12-hour format, and think in PKT. Many sessions arrive from search engines on a movie or city page, not on `/`.

### A.2 The questions every screen must answer

1. What is showing? (on a day, in all cities or one)
2. Where is it showing?
3. At what times, as published?
4. Which cinemas are near me? (only if I ask)
5. Do we actually know seat availability, and as of when?

If a screen does not help answer one of these, it does not need the element.

### A.3 Design principles

1. **Colour means status.** The interface is steel grey. The only saturated colours are the three seat and health states (green, amber, red). An amber button or a red heading would make a status colour mean two things. **[Req]** owner "steel grey only"; ui.md §1.1 pick B; **[Rec]**.
2. **Only what the data says.** No date, time, seat state, rating, count or "coming soon" the data does not contain. Unknown seat status looks like no status at all. **[Req]** plan §9.3, §10.6.
3. **Times are the content.** Showtimes are set large, bold and in tabular figures; everything else on a time chip is secondary.
4. **Location lives in one place.** One city control in the nav; the page heading states the context once. **[Req]** §0.3.
5. **Absolute times, not "18 minutes ago".** Pages are cached for up to 5 minutes (ISR) and edge-cached, so relative times would be wrong on arrival. Every timestamp is a PKT clock time. **[Rec]**, based on the cache design in plan §9.1.
6. **Every image earns its request.** At most 18 poster and backdrop requests per page view, none with the kill switch on. **[Req]** plan §11.3.4.
7. **Quiet chrome, loud content.** Type size and weight carry hierarchy; borders and fills are kept to what identifies a control or groups content.

### A.4 Visual direction: Midnight Projector, applied to the steel system (palette superseded by §0.5)

The research report recommends **Midnight Projector**: neutral obsidian surfaces, a cool slate secondary text, hairline borders, tabular figures for times, three lines of metadata per card, availability-first movie pages, explicit freshness, and an amber accent. This spec adopts the direction with two changes forced by owner decisions and measurement:

| Midnight Projector element | Decision | Why |
|---|---|---|
| Neutral obsidian canvas `#090A0D` | **Keep the live `#0F1115`** | Same role; the live value is already contrast-checked and shipped. The difference is not visible enough to justify churn. |
| Text `#F3F4F6`, secondary `#9CA3AF` | **Same values as live** | Already the steel tokens. |
| Hairline borders `#252936` | **Adopted for decoration only** | At 1.37:1 on the canvas (computed) a hairline cannot mark a control; controls keep the 3:1 `--control` border. |
| Amber accent `#F59E0B` for active pills and booking | **Rejected** | Owner: steel grey only, no brand accent. Measured: `#F59E0B` against the `filling` amber `#FBBF24` is 1.29:1, so an active day pill and a "Few seats left" state would be indistinguishable in hue. Active states use the inverted steel fill instead. See §M, Q1. |
| Plus Jakarta Sans (+ JetBrains Mono) | **Rejected; keep Manrope** | Owner chose Manrope (Figma Q2). Removing its preload made LCP worse (2,991 → 3,528 ms simulated, F-007 notes); a font swap would need the same measurement. Tabular figures come from `font-variant-numeric`, not a second family. |
| Backdrop-free movie header, no decorative hero | **Not adopted** | Owner chose the 5-movie backdrop hero and the movie backdrop (Figma Q1, Q4; #274). The LCP concern is real (§M, U3). |
| 3-line card metadata, freshness, hall labels, late-night labels, skip link | **Adopted** | See §0.4 and §E. |

The result: a dark, monochrome cinema guide whose few distinct details are:

- the **lit state**: the selected day, chip or tab becomes a solid light frame (`--foreground` fill, `--background` text), like a lit screen in a dark hall;
- **big tabular times** on raised chips;
- a **1px light hairline inside every poster** so dark posters keep their edge on a dark page;
- the large, tightly set display type for page titles (owner's Figma choice).

### A.5 What the design deliberately avoids

- A brand accent colour; gradients other than the hero's legibility scrim; glow; neon borders.
- Blur, except the floating nav capsule's backdrop (which needs it to stay legible over posters) and the blurred-poster hero fallback (which reuses an image already requested).
- Ratings, stars, review counts, "Trending", "Top 10", "#1" rank badges. **[Req]** owner "no ratings"; rank badges imply a popularity measure the data does not have.
- City-wide session lists (except the short list on city pages, M32), "Find a showtime", a "By movie / By cinema" view toggle, a chain browsing strip, cinema facility tags (Recliner, Gold), city pills with counts on the homepage. **[Req]** owner's deferred list, or the data does not exist.
- Emoji as icons; icons that only decorate.
- Login, favourites, watchlists, price, seat maps, "Book now" buttons that imply we sell tickets.
- A light theme, a theme toggle, `prefers-color-scheme` styling, a stored theme. **[Req]** owner 2026-12-07; plan §9.3.

---

## B. Visual identity

### B.1 Colour

#### B.1.1 Palette (the only raw colours)

| Name | Hex | Used for |
|---|---|---|
| Obsidian | `#0F1115` | Page background; text on light fills |
| Surface | `#22262C` | Cards, panels, notices, popovers |
| Graphite | `#2A2F36` | Raised fills: time chips |
| Slate | `#4B5563` | Decorative dividers and card edges only |
| Muted | `#9CA3AF` | Secondary text; control borders and icons |
| Silver | `#D1D5DB` | Links in running text; hover fill of the primary button |
| White | `#F3F4F6` | Primary text; the lit (selected) fill; focus ring |
| Green | `#4ADE80` | Seats available; source "Up to date" |
| Amber | `#FBBF24` | Few seats left; data out of date; source partly updated |
| Red | `#F87171` | Sold out; source failed or blocked |

Status tints (status colour at 10% over the surface): green `#263834`, amber `#38352B`, red `#372E33`. They are badge backgrounds only.

There are no other colours. The poster and backdrop images are the colour on the page.

#### B.1.2 Computed contrast (WCAG 2.x relative luminance, from hex)

Computed on 2026-12-14 for this spec. Text needs 4.5:1 (3:1 for 24px+ or 18.66px+ bold); boundaries and icons that identify a control need 3:1.

| Foreground | on Obsidian | on Surface | on Graphite | Allowed use |
|---|---|---|---|---|
| White `#F3F4F6` | 17.17 | 13.81 | 12.25 | Any text |
| Silver `#D1D5DB` | 12.82 | 10.32 | 9.15 | Any text |
| Muted `#9CA3AF` | 7.44 | 5.99 | 5.31 | Secondary text; control borders and icons |
| Slate `#4B5563` | 2.50 | 2.01 | 1.78 | **Decoration only.** Never text, never a control's only edge |
| Green `#4ADE80` | 10.84 | 8.72 | 7.73 | Status text, dots |
| Amber `#FBBF24` | 11.32 | 9.10 | 8.07 | Status text, dots |
| Red `#F87171` | 6.83 | 5.49 | 4.87 | Status text, sold-out chip border |

Other pairs:

| Pair | Ratio |
|---|---|
| Obsidian text on White (lit state, primary button) | 17.17 |
| Obsidian text on Silver (primary button hover) | 12.82 |
| Green on its tint / Amber on its tint / Red on its tint | 7.10 / 7.35 / 4.74 |
| White badge text on 85% Obsidian over a white poster (worst case) | 11.18 |
| Muted on the placeholder poster fill (8% White over Surface, `#33363C`) | 4.77 |
| Graphite fill vs Obsidian | 1.40: a fill alone never identifies a control; add the `--control` border or the lit state |

The research report's own figures differ from these computed values: `#9CA3AF` on `#090A0D` is 7.80 (report: 7.3); `#090A0D` on `#F59E0B` is 9.22 (report: 9.8); `#F3F4F6` on `#090A0D` is 17.99 (report: 17.4). Its "Unknown" neutral `#6B7280` is 4.09 on `#090A0D`, below 4.5, so it is not used for text here.

#### B.1.3 Pairs that need testing in a browser

These depend on what is under them and cannot be settled by arithmetic:

- **Nav capsule over imagery.** The capsule is Surface at partial opacity with a blur. At 82% (live) over a pure white area, Muted text drops to 3.34:1, which fails. At 92% it is about 4.7:1 (computed). Spec: 92% (Δ13). Check the capsule over the brightest live backdrops.
- **Hero and movie-header text over backdrops.** Legibility comes from the scrim gradient; check the title, meta line and buttons over the five brightest current backdrops.
- **Format badges on posters**: computed worst case above; confirm on real posters.
- **Focus ring on the lit state.** The White ring sits 2px outside a White-filled pill, against the page background (17.17:1); confirm the gap is visible at 1x zoom.

### B.2 Typography

**Family [Req]:** Manrope, variable, Latin subset, self-hosted through `next/font` (`display: swap`, preloaded). Fallback stack: `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Nastaliq Urdu", "Noto Naskh Arabic", Tahoma, sans-serif`, so movie titles in Urdu script render in a system font that carries it.

**Weights:** 400 (running text), 500 (labels), 600 (controls, card titles), 700 (headings, times). No other weights.

**Figures:** `font-variant-numeric: tabular-nums` on every `<time>`, time chip, count and distance, so columns of times line up. **[Asm]** Manrope's Latin subset includes the `tnum` feature; verify in the built font file (A2 in §M).

**Scale:**

| Token | Size | Line height | Tracking | Weight | Use |
|---|---|---|---|---|---|
| `text-xs` | 12px | 16px | 0 | 500–600 | Badges, chip second line, eyebrow, legal lines. **Nothing is smaller than 12px.** |
| `text-sm` | 14px | 20px | 0 | 400–600 | Card metadata, notices, filter labels |
| `text-base` | 16px | 24px | 0 | 400 | Running text; **time on a chip (700)** |
| `text-lg` | 18px | 28px | -0.01em | 600 | Cinema name in a card; city group heading (h3) |
| `text-xl` | 20px | 28px | -0.015em | 700 | Card headings on detail pages |
| `text-section` | clamp(28px → 40px) | 1.1 | -0.045em | 700 | Section h2 |
| `text-title` | clamp(36px → 60px) | 1.0 | -0.05em | 700 | Page h1 (page shell, movie title) |
| `text-display` | clamp(44px → 88px) | 0.95 | -0.055em | 700 | Hero movie title only (uppercase) |

Rules:

- One h1 per page. Uppercase only for the hero title, the page-shell title and the eyebrow label.
- The eyebrow (12px, 700, 0.14em tracking, uppercase, Muted) appears at most twice per page.
- Running text lines: 45–75 characters (`max-width: 65ch` on prose).
- Long movie titles wrap; they are never truncated in headings. In grid cards they clamp at 3 lines with the full title in the accessible name.

### B.3 Spacing

Base unit 4px. Use only these steps:

| Token | px | Typical use |
|---|---|---|
| `1` | 4 | Icon-to-text gap inside a badge |
| `2` | 8 | Gap between chips; between card lines |
| `3` | 12 | Card padding on phones; gap between grid rows of chips |
| `4` | 16 | Card padding; page side padding on phones |
| `6` | 24 | Gap between blocks inside a section; side padding from 640px |
| `8` | 32 | Gap between sections on phones; side padding from 1024px |
| `12` | 48 | Gap between sections from 1024px |
| `16` | 64 | Space above the footer |

Grid gutters: 16px column gap, 24px row gap in the poster grid.

### B.4 Radius

One radius per nesting level, so nested shapes read as nested:

| Token | Value | Applies to |
|---|---|---|
| `--radius-poster` | 6px | Posters, poster placeholders, skeleton posters |
| `--radius-control` | 8px | Buttons, chips, day tabs, time chips, fields, notices |
| `--radius-card` | 14px | Cards, panels, popovers, the status table wrapper |
| pill (999px) | — | The nav capsule and the phone tab bar only |

### B.5 Elevation

Elevation is expressed by **surface step plus edge**, not by shadow: Obsidian (page) → Surface (card, 1px Slate edge) → Graphite (chip on a card).

Shadows are allowed only on layers that float over scrolling content: the nav capsule, the phone tab bar and popovers. They use the existing `--header-shadow`. No card, poster or button has a shadow.

### B.6 Icons

- One set, drawn in-house as inline SVG: 24px grid, 2px stroke, round caps and joins, `currentColor`, `aria-hidden="true"`.
- Rendered sizes: 14px (in pills), 16px (buttons), 20px (tab bar, location bar).
- The full set: search, pin (location), chevron down, external arrow (↗), back, close, more (three dots), previous, next, clapper (poster placeholder). Adding an icon needs a reason a user would notice.
- Icons that stand alone inside a button get an accessible name on the button (§I.4).
- No emoji anywhere in the interface.

### B.7 Posters and images

**Posters [Req, plan §11.3.4]:**

- Ratio 2:3. Width and height attributes come from the stored size, so space is reserved before the image arrives.
- Radius 6px, Surface background while loading.
- A 1px inner hairline in White at 8% opacity (`outline: 1px solid color-mix(in srgb, var(--foreground) 8%, transparent); outline-offset: -1px`) **[Rec]** so a dark poster keeps its edge on the dark page.
- Plain `<img>` with `srcset` and `sizes`; `decoding="async"`; `loading="lazy"` except the first row (`eager`, normal priority).
- Hover (pointer devices): the image scales to 1.035 inside its frame over `--motion-slow`. None with reduced motion.

**Placeholder [Req]:** drawn in the page, no request. Same 2:3 frame, fill `color-mix(White 8%, Surface)`, the clapper icon at one third of the width and "No poster" in 12px Muted. Its accessible name is "{Title} (no poster)". Used when:

- the movie has no poster (`poster: null`);
- `NEXT_PUBLIC_IMAGES_ENABLED=false` (every poster);
- the image fails to load (`onError`, once).

**Backdrops (hero and movie header) [Req, owner]:** TMDB stills through the same Worker, w640 / w780 / w1280 / w1920 as stored. A bottom scrim from the page background (100% → 0%) carries the text. A missing or failed backdrop falls back to the movie's poster over a blurred copy of the same file (one request). If that fails too, the plain Surface remains.

---

## C. Design tokens

Tokens live in `web/src/app/globals.css` (`:root` for values, `@theme inline` to expose them to Tailwind). Components use **role** tokens, never raw palette tokens, except where noted.

### C.1 Colour roles

| Token | Value | Role |
|---|---|---|
| `--background` | `var(--steel-obsidian)` | Page background; text on lit fills |
| `--surface` | `#22262C` | Cards, panels, popovers, notices |
| `--raised` (new, Δ14) | `var(--steel-graphite)` | Time chip fill |
| `--foreground` | `var(--steel-white)` | Primary text; lit fill |
| `--muted` | `var(--steel-muted)` | Secondary text |
| `--link` | `var(--steel-silver)` | Links in running text (underlined) |
| `--border` | `var(--steel-slate)` | Decorative edges and dividers (never the only edge of a control) |
| `--control` | `var(--steel-muted)` | The 1px border of anything you can operate (3:1) |
| `--focus` | `var(--steel-white)` | Focus ring |
| `--status-available` | `#4ADE80` | Seats available; "Up to date" |
| `--status-filling` | `#FBBF24` | Few seats left; out-of-date data; "Partly updated" |
| `--status-soldout` | `#F87171` | Sold out; source failed or blocked; load errors (icon or edge only) |
| `--seat-{available,filling,soldout}-bg` | `#263834`, `#38352B`, `#372E33` | Status badge fills |
| `--seat-{available,filling,soldout}-fg` | the status colour | Status badge text |
| `--header-bg` | Surface at **92%** (Δ13) | Nav capsule and tab bar |
| `--hover-fill` | White at 8% | Hover on quiet items (menu rows) |
| `--current-fill` | White at 10% | The current tab in the nav |

Removed: `--accent` (defined, used nowhere, duplicates `--muted`). The status colours double as the error, warning and success colours; there are no separate `--danger`/`--warning` tokens.

### C.2 Type, space, shape, motion

| Group | Tokens |
|---|---|
| Font | `--font-manrope` (next/font) then `--font-sans` (fallback stack) |
| Type | Tailwind `text-xs`…`text-xl`, plus `text-section`, `text-title`, `text-display` (§B.2) |
| Space | Tailwind's 4px scale, steps in §B.3 only |
| Radius | `--radius-poster` 6px, `--radius-control` 8px, `--radius-card` 14px |
| Layout | `--bar-h` 56px (phone) / 64px (from 900px); `--tabbar-h` 64px; `--nav-gap` 8px; `--nav-clear` = 2 × gap + bar; `--container-max` 1536px (new name for the `max-w-[96rem]` used inline) |
| Motion | `--motion-ease` `cubic-bezier(0.22, 1, 0.36, 1)`; `--motion-ease-in-out` `cubic-bezier(0.65, 0, 0.35, 1)`; `--motion-fast` 160ms; `--motion-base` 240ms; `--motion-slow` 380ms; all become 1ms under `prefers-reduced-motion: reduce` |
| Touch | 44px minimum height for every control (new shared value `--touch-min: 44px`, Δ12) |

### C.3 CSS (the parts that change)

```css
:root {
  color-scheme: dark;
  /* …palette unchanged… */
  --raised: var(--steel-graphite);          /* new: time chip fill */
  --container-max: 96rem;                   /* new name for an existing value */
  --touch-min: 44px;                        /* new: one target size */
  --header-bg: color-mix(in srgb, var(--surface) 92%, transparent); /* was 82% */
  /* --accent removed */
}
@theme inline {
  --color-raised: var(--raised);
  /* --color-accent removed */
}
```

---

## D. Global application layout

### D.1 Page frame

```
┌ skip link (visible on focus only) ───────────────────────────────┐
│ nav capsule (fixed, floating)                                     │
│ <main id="main-content">                                          │
│   page content, max 1536px wide, side padding 16 / 24 / 32px      │
│ </main>                                                           │
│ footer                                                            │
│ phone tab bar (fixed, under 900px)                                │
└───────────────────────────────────────────────────────────────────┘
```

- Content max width: 1536px, centred. Side padding: 16px under 640px, 24px from 640px, 32px from 1024px (Δ15).
- Content starts below `--nav-clear` except on pages whose header runs up behind the nav (the city hero, the movie header, the cinema header), which pad their own text below it.
- Under 900px, `body` has bottom padding of `--tabbar-h` plus the safe-area inset, so the footer is never hidden behind the tab bar.

### D.2 Skip link (Δ1)

`<a href="#main-content" class="skip-link">Skip to main content</a>`, the first element in `<body>`. Hidden off-screen until focused, then shown at top-left above the nav (z-index above the capsule), as a primary button. Every page's `<main>` has `id="main-content"` and `tabindex="-1"`.

### D.3 Nav

**[Req]** owner: a floating capsule that never collapses; menu Movies, Cinemas, Near me; search inside the capsule; no logo yet.

From 900px (one capsule, centred, 64px tall):

```
( Cinema Ki Wadi   Movies  Cinemas  Near me   [Search  /]   [pin All cities v]  [...] )
```

Under 900px (top capsule 56px, edge to edge with 8px gaps; tab bar at the bottom):

```
( Cinema Ki Wadi            [pin Lahore v]  [...] )
                    …page…
( [Movies]  [Cinemas]  [Near me]  [Search] )      ← tab bar, 64px, icons over labels
```

| Element | Spec |
|---|---|
| Wordmark | `SITE_NAME` in Manrope 700, 16px (18px from 900px), White, `translate="no"`. Links to `/`. Accessible name "Cinema Ki Wadi, home". Leave 32px to its left free for the future logo; no placeholder mark. |
| Tabs | Movies → the current scope's city page (or `/`); Cinemas → the same page's `#cinemas`; Near me → `/near-me`. Current tab: `aria-current="page"`, `--current-fill` background, White text. Others: Muted, White on hover. |
| Search | From 900px a 132px "Search /" pill that widens into the field inside the capsule; under 900px a tab-bar item that opens the field over the whole top capsule with a Back button. `/` opens search from anywhere except a text field or an open dialog. Details in §F.4. |
| City control | The **only** city selector on the site (§F.2). Shows the pin icon, the current scope's name ("All cities", "Lahore") and a chevron. Under 400px the name truncates with an ellipsis after 12 characters; the accessible name always has the full name ("City: Rawalpindi"). |
| More | Three-dot button, accessible name "More". Menu: About, Privacy, Status, Contact (mailto). |

The capsule's fill is `--header-bg` with a 16px backdrop blur and `--header-shadow`. It is the one place blur is used for chrome.

### D.4 Footer

As live: a `<nav aria-label="Site">` with three groups, in columns (2fr 1fr 1fr) from 768px and as `<details>` disclosures (48px rows) on phones:

| Group | Contents |
|---|---|
| Cities | Plain links to every city page, two columns from 640px. This is a site index for people and crawlers, not a selector: it changes no saved choice and has no "current" state. |
| Browse | Movies, Cinemas, Near me, Search. |
| Cinema Ki Wadi | About, Privacy, Status, Contact (mailto). |

Under the groups, after a Slate divider: "Showtimes come from cinema websites. Always confirm on the cinema's site." and the TMDB logo with its notice (required by plan §11.3.5).

Footer: Surface background, 1px Slate top border, 64px above it, 14px text, Muted links that turn White on hover.

### D.5 Breakpoints

| Name | Min width | What changes |
|---|---|---|
| phone | 0 | 2-column poster grid; stacked cards; tab bar; scrolling day and filter rows |
| `sm` | 640px | Side padding 24px; movie header goes side by side (poster left) |
| `md` | 768px | 3-column grid; footer in three columns; location bar inline |
| nav | 900px | One capsule with tabs and the Search pill; tab bar removed |
| `lg` | 1024px | 4-column grid; side padding 32px; showtime cards put times beside the cinema details; filters and day tabs share a row; hero Previous/Next move to the screen edges; 2-column prose on About and Privacy |
| `xl` | 1280px | 5-column grid |
| `2xl` | 1536px | 6-column grid; content stops growing |

Tablet means 768–1023px: phone navigation patterns stop at 900px, desktop layouts start at 1024px.

---

## E. Page-by-page specification

Common to every page: nav, skip link, `<main id="main-content">`, footer. Image budgets are plan §11.3.4 and count poster **and** backdrop requests made on page load.

### E.1 `/` — All cities (default homepage)

**Purpose.** Show what is playing today across every listed city, and make choosing a city one obvious action. **[Req]** §0.3; architecture §9 route table; owner PR 2c.

**Rendering.** ISR 300s. Server data: `/movies?date=` (no city) and `/cinemas`.

**Hierarchy and order:**

1. **Hero** (owner decision): up to 5 of the day's movies at the most cinemas, each with backdrop, title, runtime · top genre, a one-line synopsis (2 lines from 640px), a primary "Showtimes" button (to the movie page) and a secondary "Details" link. "01 — 05" counter, progress line, Previous/Next. Height `clamp(420px, 52vh, 640px)` from 1024px. No city name in the hero.
2. **Location bar** (overlaps the hero's faded foot):
   - h1 **"Now showing"**;
   - one line: "At {N} cinemas in {M} cities · Latest update {7:08 PM} PKT", counts from the data;
   - when a saved city exists: one secondary button "Show {Lahore}, your saved city" (live behaviour, kept; it is a shortcut to a saved choice, not a selector).
3. **Out-of-date bar** (only when every listed cinema is older than 6 hours): amber notice "Showtimes may be out of date. Last updated {Mon, 7 Dec, 9:10 AM} PKT."
4. **Toolbar**: day tabs; Sort; Language and Format filters; genre chips (with counts, only genres playing that day); a status line "{24} movies · Shows after midnight are listed under the next day."
5. **Poster grid**: 12 posters, then "Show more ({n} more)" loads 18 per click.
6. **Cinemas** (`#cinemas`): h2 "Cinemas" with "{N} cinemas, {k} with shows today". Grouped **by city** under h3 city headings (Lahore first, then the bundled order); A–Z inside each group; cards do not repeat the city.
7. Footer.

**Desktop wireframe (1440px):**

```
┌──────────────────────────────────────────────────────────────────────────────┐
│        ( Cinema Ki Wadi  Movies Cinemas Near me [Search /] [pin All cities v] [...] )
│ ░░░░░░░░░░░░░░░░░░░░░░░ backdrop, full bleed ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
│ <   MOVIE TITLE IN DISPLAY TYPE                                             > │
│     2h 30m · Drama                                                            │
│     One line of synopsis from TMDB…                                           │
│     [Showtimes]  Details                                   01 — 05  ───────   │
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░ fades to background ░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
│  ┌────────────────────────────────────────────────────────────────────────┐   │
│  │ pin  NOW SHOWING                              [Show Lahore, your saved city]│
│  │      At 24 cinemas in 9 cities · Latest update 7:08 PM PKT             │   │
│  └────────────────────────────────────────────────────────────────────────┘   │
│  [Today 14][Tomorrow 15][Wed 16][Thu 17]…      Sort [Most cinemas v]          │
│  [All 31][Action 6][Drama 9][Comedy 4]…     Language [All v]  Format [All v]  │
│  31 movies · Shows after midnight are listed under the next day.              │
│  ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐                                    │
│  │2:3 │ │2:3 │ │2:3 │ │2:3 │ │2:3 │ │2:3 │   5 columns at 1440                │
│  └────┘ └────┘ └────┘ └────┘ └────┘ └────┘                                    │
│  Title     Title     …                                                        │
│  2h 10m, Action                                                               │
│  At 7 cinemas  [PG]                                                           │
│                    [ Show more (19 more) ]                                    │
│  CINEMAS                                                                      │
│  24 cinemas, 21 with shows today                                              │
│  Lahore                                                                       │
│  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐                  │
│  │ Cinepax          │ │ Universal       │ │ …                │                 │
│  │ Packages Mall    │ │ Emporium Mall   │ │                  │                 │
│  │ 8 movies today   │ │ 6 movies today  │ │                  │                 │
│  │ [View cinema] Directions ↗          │                    │                 │
│  └─────────────────┘ └─────────────────┘ └─────────────────┘                  │
│  Karachi                                                                      │
│  …                                                                            │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Phone wireframe (390px):**

```
┌──────────────────────────────────┐
│( Cinema Ki Wadi [pin All cities v][…])│
│░░░░░ backdrop (w640 copy) ░░░░░░░│
│ MOVIE TITLE                       │
│ 2h 30m · Drama                    │
│ [Showtimes]  Details      01 — 05 │
│┌────────────────────────────────┐│
││ NOW SHOWING                     ││
││ At 24 cinemas in 9 cities       ││
││ Latest update 7:08 PM PKT       ││
│└────────────────────────────────┘│
│ [Today][Tomorrow][Wed 16][Thu → │  scrolls, snaps
│ [All 31][Action 6][Drama 9] →   │  scrolls
│ [Filters (2)]   Sort [Cinemas v] │
│ 31 movies                         │
│ Shows after midnight are listed   │
│ under the next day.               │
│ ┌──────┐ ┌──────┐                 │
│ │ 2:3  │ │ 2:3  │  2 columns      │
│ └──────┘ └──────┘                 │
│ Title    Title                    │
│ …                                 │
│( Movies  Cinemas  Near me  Search )│
└──────────────────────────────────┘
```

**Interactions.**

- Day, sort and filters live in the URL (`?date=`, `?genre=`, …); filters apply in the browser to the loaded day; changing the day fetches that day.
- Choosing a city in the nav goes to `/{city}` and saves it. Choosing "All cities" returns here and forgets the saved city.
- No geolocation request on load, ever.

**Responsive.** Above. On phones, Language and Format sit behind one "Filters" button that opens a bottom sheet (`<dialog>`); the button shows the number of active filters.

**Loading.** The server sends the first day's content in the HTML. A day change keeps the old grid at 50% opacity with `aria-busy="true"` and a polite "Loading {Wed 16}…" for screen readers; after 300ms without data it swaps to poster skeletons (2:3 blocks + two text lines), the same count as the grid had.

**Empty.**

- Today after the last show: the page opens on tomorrow, with "No more shows today, so this is tomorrow's list." (live rollover, kept).
- A day with no shows anywhere: "No showtimes are listed for {Wed 16} yet. Cinemas publish their schedules at different times, so later days can fill in." plus a "Back to today" button.
- Filters with no match: "No movies match these filters." plus "Clear filters".

**Error.** The movie list failed: a notice in place of the grid, "Couldn't load showtimes. Try again" (button refetches). The cinemas section fails separately: "Couldn't load cinemas. Try again". Never raw error text.

**Images.** At most 18 on load: the hero's first backdrop plus the grid's first 12 posters (lazy, except the first row eager), with hero slides 2–5 inside the remaining budget. **No `fetchpriority="high"` on this page** (Δ7, see §M U3). Widths: posters w185/w342 only; backdrops per §B.7.

### E.2 `/{city}` (for example `/lahore`)

Same template as `/`, scoped to one city. Differences only:

| Part | `/{city}` |
|---|---|
| h1 | "Now showing in Lahore" (the single in-content mention of the city; it is also the SEO heading) |
| Location bar line | "At {6} cinemas · Latest update 7:08 PM PKT" |
| Saved-city button | Shown only if the saved city is a different city |
| Cinemas section | h2 "Cinemas" (not "Cinemas in Lahore"); no city groups; cards show the area (first part of the address) only |
| Cinema order | A–Z; nearest first when a location is already known (Δ3), with the caption "Nearest first" and each card's distance (§F.12) |
| Empty day | "No showtimes are listed in Lahore for {Wed 16} yet…" is not used; the city is the page's context, so the copy is the same as on `/` |
| Unknown slug | Custom 404 (`dynamicParams = false`) |

**Rendering.** ISR 300s, `generateStaticParams` from the bundled cities.

### E.3 `/movies/[slug]` — movie details and showtimes

**Purpose.** Everything needed to pick a show of this movie: what it is, where and when it plays, and the hand-off to book. **[Obs]** JustWatch: availability first, with an anchor to "Where to watch" and an update timestamp.

**Hierarchy and order:**

1. **Detail header** (up behind the nav): backdrop (when stored ≥1600px wide) or the blurred poster; the poster (2:3, 200px wide from 640px, 128px on phones); h1 title; original title when different (Muted); facts line "2h 30m · English, Urdu · PG · 2026" (each item only when known); genre tags (max 3, 12px, Control border); synopsis (4 lines on phones with "Read more" `<details>`, full from 640px); one primary button **"Showtimes"** (scrolls to `#showtimes`) and a TMDB trailer link when TMDB provides one.
2. **Showtimes** (`#showtimes`):
   - h2 "Showtimes in Lahore" or "Showtimes in all cities". This heading is the only place the scope is named. There is **no city control here** (Δ2); the nav changes it (§G.2).
   - the booking reminder notice: "Times come from each cinema's website. Confirm when you book."
   - day tabs (§F.8) and the midnight line;
   - filters that only appear when their values vary that day: Format, Language, Time of day (Morning before 12:00, Afternoon 12–17, Evening 17–21, Night 21:00 onwards). **[Rec]** This also covers the research's "group dense schedules" point without a second layout.
   - one **showtime card per cinema** (§F.10). Order: nearest first when a location is known, else the earliest show first. On "All cities", cards are grouped under h3 city headings.
3. **More movies** (M13): a sideways row of the scope's other movies as poster cards. The posters load lazily, so the first screen still loads only the movie's own images.
4. Footer.

**Desktop wireframe (1440px):**

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ░░░░░░░░░░░░░░░ backdrop or blurred poster, faded ░░░░░░░░░░░░░░░░░░░░░░░░░░ │
│  ┌───────┐  MOVIE TITLE                                                      │
│  │ 2:3   │  2h 30m · English · PG · 2026                                     │
│  │poster │  [Drama] [Thriller]                                               │
│  │ w342  │  Synopsis paragraph, up to ~65ch per line…                        │
│  └───────┘  [Showtimes]   Trailer ↗                                          │
│                                                                              │
│  SHOWTIMES IN LAHORE                                                         │
│  ┌ Times come from each cinema's website. Confirm when you book. ┐           │
│  [Today 14][Tomorrow 15][Wed 16]…       Shows after midnight are listed      │
│                                         under the next day.                  │
│  Format [All v]  Language [All v]  Time [Any v]                              │
│  ┌──────────────────────────────────────────────────────────────────────┐    │
│  │ Cinepax Packages Mall                │ [7:15 PM ↗] [9:45 PM ↗]        │    │
│  │ Packages Mall, Walton Road           │  3D · Hall 2  Urdu · Hall 4     │    │
│  │ 2.4 km · approx. straight-line dist. │ [12:15 AM ↗]                    │    │
│  │ ● Seats available · Seat info as of  │  Fri night · Hall 1             │    │
│  │   1:00 PM PKT                        │                                │    │
│  │ Directions ↗  ·  View cinema         │                                │    │
│  └──────────────────────────────────────────────────────────────────────┘    │
│  ┌──────────────────────────────────────────────────────────────────────┐    │
│  │ Universal Emporium                   │ [6:20 PM ↗] [9:00 PM]           │    │
│  │ Emporium Mall, Johar Town            │  Screen 6     no booking link   │    │
│  │ Seat status not available            │                                │    │
│  └──────────────────────────────────────────────────────────────────────┘    │
│  ALSO SHOWING                                            All 24 movies →     │
│  [Title] [Title] [Title] …                                                   │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Phone (390px).** The header stacks: poster (128px) left of the title and facts, synopsis under both, then the Showtimes button full width. Showtime cards stack: cinema details on top, a wrapping grid of time chips below (2 or 3 per row at 96px minimum width, 8px gaps). Filters go behind one "Filters" button.

**Loading.** The header is server-rendered (ISR 3600s). Showtimes load in the browser: `ShowtimesSkeleton` (2 card shapes with 4 chip blocks each, 44px tall), `role="status"`, "Loading showtimes…".

**Empty.**

- No shows that day in the scope: "No showtimes for this movie {today} in Lahore." Then, **[Rec]** only in this state, a line listing the other cities that have it that day, as links: "Showing in Karachi and Islamabad." (needs one all-cities request; see §L.7). Plus "Try another day" (focus moves to the day tabs).
- Filters with no match: "No shows match these filters." plus "Clear filters".
- Movie not currently showing anywhere: the header, then "No showtimes are listed for this movie right now." and "All movies" link.

**Error.** "Couldn't load showtimes. Try again". Unknown slug: the movie 404 ("This movie isn't listed").

**Images.** One request: the hero poster (w342/w780) with **`fetchpriority="high"`, the only element on the site that has it** (Δ7). The backdrop counts against the page; see §M U3 for the backdrop vs. poster priority question. The blurred fallback reuses the poster file.

### E.4 `/cinemas/[id]` — cinema details and its programme

**Purpose.** One cinema: where it is, whether its data is current, and every movie and time it lists for a day.

**Order:**

1. **Header** on a quiet steel band (no picture, no monogram): eyebrow "Cinema in Lahore" (the city appears here once); h1 cinema name; full address with the pin icon; freshness "Showtimes as of 7:08 PM PKT" (or the stale note); seat line for the cinema ("Seat info as of 1:00 PM PKT" or "Seat status not available"). Actions: **Directions ↗** (primary, OpenStreetMap at the cinema's coordinates), **Cinema website ↗** (secondary), phone number as a `tel:` link when known.
2. **Programme**: h2 "Showtimes", booking notice, day tabs with the midnight line, then one card per movie: poster (w185, first 12 only; the rest get the placeholder at the same size so columns line up), title (link to the movie page with `?city=`), "PG · 2h 10m · Drama", time chips beside them from 1024px, below on phones.
3. Footer.

**Wireframe (desktop):**

```
│ CINEMA IN LAHORE                                                        │
│ Cinepax Packages Mall                          [Directions ↗]            │
│ pin Packages Mall, Walton Road, Lahore          Cinema website ↗         │
│ Showtimes as of 7:08 PM PKT                     042 111 …                │
│ Seat info as of 1:00 PM PKT                                              │
│                                                                          │
│ SHOWTIMES                                                                │
│ ┌ Times come from each cinema's website. Confirm when you book. ┐        │
│ [Today 14][Tomorrow 15][Wed 16]…                                         │
│ ┌────┐ Movie Title                  [3:30 PM ↗] [6:45 PM ↗] [9:50 PM ↗]  │
│ │2:3 │ PG · 2h 10m · Drama           2D · Hall 1  3D · Hall 2  …         │
│ └────┘                                                                   │
```

**Empty.** "{Cinema} has no showtimes listed for {Wed 16}." If the cinema's latest successful update is older than 24 hours, add: "Its schedule was last read {Mon, 7 Dec, 9:10 AM} PKT." Never pad with other cinemas.

**Error.** Programme failed: "Couldn't load showtimes. Try again". Unknown id: the 404.

**Images.** One poster per movie, w185/w342, all lazy (2026-12-25: the old limit of 12 left later movies without a poster). No high priority.

### E.5 `/near-me`

**Purpose.** The nearest cinemas to the user, computed in the browser. Client-rendered, `noindex`. **[Req]** plan §9.3, §12.4.

**States and order:**

1. Page header: eyebrow "Near me", h1 "Cinemas near you", lead "Your location stays on this device. Distances are worked out in your browser and never sent to our servers."
2. **Before a location is known** (default; nothing requested on load):

```
┌─────────────────────────────────────────────────────────────┐
│ Find the cinemas closest to you. Your browser will ask for  │
│ permission first.                                           │
│ [Use my location]   [Choose a city]                         │
└─────────────────────────────────────────────────────────────┘
```

   "Choose a city" opens the nav's city menu (Δ4); it is not a second list. Picking a city there measures from the city centre.
3. **Locating**: the primary button shows "Finding your location…" and is disabled; a polite live region says the same.
4. **Located**: a caption line "Nearest first, from your location." (or "…from the centre of Lahore." when a city was picked) with **Forget my location** (when the point is from GPS). Then up to 10 cinema cards, one or two columns (two from 1024px): name, distance label "2.4 km · approx. straight-line distance", area, city (only when the list spans more than one city), Directions ↗, View cinema, and a "Today's showtimes" disclosure that loads that cinema's times as text chips when opened.
5. **Denied / timed out / unavailable**: the panel stays, with a status message ("Location permission was denied." / "Finding your location took too long." / "Your location isn't available on this device.") followed by "Choose a city instead." and the Choose a city button focused. The user stays on the page.

**Images.** None. **Loading.** `ListSkeleton` rows while the cinema list loads. **Error.** "Couldn't load cinemas. Try again".

### E.6 `/search`

**Purpose.** Find a movie or a cinema by name. Client-rendered, `noindex`. **[Req]** plan §9.3, P3-09.

**Order:**

1. Page header: eyebrow "Search", h1 "Search".
2. One large field (56px tall, 18px text) with the submit button inside its right end. Label (visible): "Movie or cinema in Lahore" or "Movie or cinema, in any city". The scope follows the nav city; there is no city filter on this page (§0.3).
3. Results, in two columns from 1024px (stacked on phones), each with an h2 and a count: "Movies (3)", "Cinemas (2)".
   - Movie result: w185 poster (max 18 on the page), title with the matched part in 700 weight, runtime · genre, "At {n} cinemas" when showing.
   - Cinema result: text row with name, area, and the city **only in "any city" scope**.
4. While typing, results filter the already-loaded lists (no request per keystroke); Enter calls `/search` and puts `?q=` in the URL.

**Empty.**

- Under 2 characters: no request; helper "Type at least 2 letters."
- No results: "Nothing matches "{query}" in Lahore." then "Check the spelling, or browse what's showing in Lahore." (link). In any-city scope: "…in any city." and "browse what's showing in every city."

**Loading.** After submit, `ListSkeleton` in each column with "Searching…". **Error.** "Search isn't working right now. Try again".

### E.7 `/status`

**Purpose.** Show, per cinema, whether its data is current. **[Req]** plan F9; **[Obs]** Showtimes.pk "Schedule Verified" and JustWatch's update line.

**Order:** page header ("Status", h1 "Data status", lead "How recently each cinema's showtimes were read. Times are PKT."), a summary line ("{21} of {24} cinemas up to date · Page updated every 5 minutes"), then the table:

| Cinema | City | State | Showtimes as of | Last successful check | Seat info (Δ16) | Recent runs |
|---|---|---|---|---|---|---|
| Cinepax Packages Mall | Lahore | Up to date | Today, 7:08 PM | Today, 7:08 PM | Yes | 7 marks |

- State is a badge with **text first**: Up to date (green), Partly updated (amber), Last update failed / Blocked by the site / Site changed, fixing (red), Not checked yet (outlined, Muted).
- Recent runs: 7 small squares, each with a text equivalent ("7 runs: 6 ok, 1 failed") for screen readers; error summaries only, never raw messages.
- Phones: the table scrolls sideways inside its rounded wrapper, with the Cinema column sticky; a "Scroll for more" hint (12px Muted) appears when it overflows.

No images. Empty: "No cinemas are listed yet." Error: "Couldn't load the status. Try again in a few minutes."

### E.8 `/about`

Page shell, ISR 3600 s (M24). Two columns from 1024px; sections marked "wide" span both:

1. **Lead**: what is playing across Pakistan, in one place; free, no ads, no tracking, no ticket sales.
2. **Why it exists** and **How it works** (four numbered steps: Collect, Match, Compare, Book).
3. **Cities and cinemas covered** (wide): each city with its cinemas, from the API; left out when the API is down.
4. **Where the showtimes come from** (robots.txt respected, check before you go, status page; seats only while `SEATS_ENABLED`) and **Movie information and posters** (TMDB logo and notice).
5. **Common questions** (wide): booking, freshness, a missing cinema, reporting a mistake.
6. **Contact and data removal** (`#contact`, the project email, Privacy) and **Part of Wadi**.
7. **More from Wadi** (wide): always the last block on the page (rulebook GR-UI-8).

### E.9 `/privacy`

Static. Sections, each one short paragraph:

1. **No accounts, no cookies, no trackers.**
2. **Your location**: requested only when you press "Use my location"; worked out on your device; a saved location stays in your browser's storage until you choose "All cities" or "Forget my location"; never sent in any request to this site.
3. **Images**: posters load from Cloudflare (`workers.dev`), which receives your IP address and this site's address, as with any web request. **[Req]** plan §9.3.
4. **Hosting**: the site and its data API run on Vercel, which receives the same request information any web host does. **[Asm]** wording to confirm against Vercel's current documentation (A4).
5. **Links out**: booking, cinema website and Directions (OpenStreetMap) links take you to other sites with their own policies.

The research report's wording ("requests routed through Cloudflare Workers… for DDoS protection, caching, and rate limiting") is **not** used: only images go through Cloudflare, and the Worker does no rate limiting (plan §11.3.2).

### E.10 404, loading, error and empty states

| State | Spec |
|---|---|
| 404 (`not-found.tsx`, HTTP 404, `noindex`) | Page shell: eyebrow "404", h1 "This page isn't showing", lead "The link may be old, or the page may have moved.", primary "Go to the home page", secondary "Search". No posters. Movie 404: h1 "This movie isn't listed", lead "It may have finished its run.", same actions. |
| Route error (`error.tsx`, `global-error.tsx`) | Eyebrow "Error", h1 "Something went wrong", lead "This part of the page couldn't be shown. Showtimes are usually back after a retry.", primary "Try again" (`reset()`), ghost "Go to the home page". No error text, no stack, no posters, `noindex`. |
| Loading (in-page) | Skeletons in the exact shape of what is coming (2:3 posters, 52px time chips, text bars); opacity pulse 1.6s, none under reduced motion; one `role="status"` with a visually hidden label per loading region. No "Loading…" text visible on its own. |
| Empty | Always: what is missing, for which day, and one action. Never a repeated "No showtimes" row per cinema; cinemas with nothing that day are left out of showtime lists. **[Obs]** the report's anti-pattern on Showtimes.pk. |
| Stale | Per cinema, after 6 hours without a successful full scrape: "Last updated {time}. Times may have changed, so check the cinema's website." Page-level amber bar only when every cinema on the page is stale. |

---

## F. Component library

Each component lists only what differs from the shared rules in §B and §I. Names match existing files where they exist.

### F.1 `SiteNav` (header and navigation)

- **Content:** wordmark, tabs, search, city control, More (§D.3).
- **States:** tab default / hover (White text) / current (`--current-fill`, `aria-current="page"`) / focus (ring). Search closed / open / open with results.
- **Behaviour:** popovers (city, More) open on click, close on Escape, outside click or selection, and return focus to their trigger. Arrow keys move within a menu; Home/End jump. Only one popover open at a time; opening search closes them.
- **Responsive:** §D.3. Under 900px the tab bar is a separate `<nav aria-label="Sections">`.

### F.2 City control and city menu (the single location selector)

- **Trigger:** `button`, accessible name "City: {name}", `aria-haspopup="listbox"`, `aria-expanded`.
- **Menu content, top to bottom:**
  1. "Use my location" (row with the pin icon). Locating: "Finding your location…" with the row disabled.
  2. A status note under it when location failed (polite live region): the messages in §K.2.
  3. Divider.
  4. "All cities" (selected when no city is chosen).
  5. Each city A–Z by the bundled order (Lahore, Karachi, Islamabad, …), the current one marked `aria-selected="true"` with a check icon.
- **Behaviour:** §G.2.
- **Variants:** none. There is no second instance anywhere. Pages that need "choose a city" (Near me's fallback, the movie page's empty state) call the nav's `openCityMenu()` (§L.2).
- **Responsive:** from 900px a popover under the trigger (max height 70vh, scrolls); under 900px a bottom sheet (`<dialog>`, full width, 70vh, drag handle not required; Close button top right).

### F.3 Location bar (`LocationBar`)

- **Content:** pin icon (decorative), h1, one freshness line, optional saved-city button.
- **Variants:** All cities, one city (§E.1, §E.2).
- **States:** normal; out-of-date bar below it (§E.1).
- **Responsive:** inline from 768px (icon, text, button in one row); stacked under it, button full width.

### F.4 Search field and results

- **Nav search:** placeholder "Movies, genres or cinemas". A frosted panel under the field, at least as wide as the field (320px minimum), in three states. With an empty box it shows "Popular in {city}": the 5 movies on at the most cinemas. With matches it shows up to 5 movies (titles first, then genre matches) with a 36px poster thumbnail, bold title and "year · genres", then up to 3 cinemas with name and address, then "See all results". With no matches it shows `Nothing matches "{q}"`, "Check the spelling, or try a genre or a cinema." and chips (two genres, a cinema) that fill the box. Arrow keys move through results (`aria-activedescendant`) and Enter opens one. Escape closes and clears in one press. × clears first, then closes. A click outside or blur closes. Thumbnails are w185 images that load lazily (owner, 2026-12-17; replaces the text-only panel).
- **Search page field:** §E.6.
- **States:** empty, typing (local results), searching (submitted), results, no results, error.
- **Input:** `type="search"`, `enterkeyhint="search"`, `autocomplete="off"`, `spellcheck="false"`, visible label on the page, `aria-label` in the nav.

### F.5 Movie card (`MovieCard`)

- **Content (three lines under the poster) [Obs]** Apple TV's three-line restraint, Disney+'s plain metadata under the artwork:
  1. Title (16px, 600, max 3 lines);
  2. "2h 10m, Drama" (runtime and first shown genre, each only when known);
  3. "At 7 cinemas" plus the certification badge when known.
- **Poster badges (top-left, max 2):** "New" (released in the last 7 days of the shown day; never for an unknown date), then the first premium format (3D, IMAX, 4DX). 12px, 600, White on 85% Obsidian.
- **Not on the card:** score, price, a "Book" button, "Now showing", the city.
- **States:** default; hover (poster zoom, title underline); focus (ring around the whole card); placeholder poster.
- **Variants:** grid (w185/w342); search result row (w185, poster 64px wide left of the text).
- **The whole card is one link**; the accessible name is the title (the poster's `alt` is "Poster: {Title}", which a screen reader reads inside the link, so keep it; do not add a second link).

### F.6 Movie metadata line

One shared formatter for "2h 30m · English, Urdu · PG · 2026": runtime (`2h 30m`, `45m`), languages (names, max 2 then "+1"), certification (as published, never mapped to another system), release year. Items that are unknown are left out with their separator. Used by the movie header and the cinema programme.

**[Asm]** Pakistani certification values (U, PG, A, 18+) come through as the cinema or TMDB publishes them; no mapping is designed until real values are reviewed (A3).

### F.7 Movie detail header

§E.3. **States:** with sharp backdrop / with blurred poster / plain surface (both failed or kill switch). The poster and title must be in the server HTML (LCP).

### F.8 Day tabs (`DateTabs`)

- **Content:** Today, Tomorrow, then the weekday name over the date ("Wed" / "16"), up to today + 7; the second week (to today + 14, the API's window) through "Choose date" (§0.6 M7).
- **Shape:** 64px minimum width, 52px tall, Control border, Muted name, White date. Selected: lit state (White fill, Obsidian text), `aria-pressed="true"`.
- **Truth rule [Req]:** list pages cannot know which days have data (no "available dates" endpoint), so every day is enabled and an empty day shows the empty state; days are never greyed out or hidden based on guesses. **[Asm/Q]** If the API later returns the days that have shows, days without shows get a "No shows" second line instead of the date, but stay selectable (§M, Q4).
- **Midnight line:** "Shows after midnight are listed under the next day." beside the tabs from 1024px, under them on phones.
- **Responsive:** one row; on phones it scrolls horizontally with `scroll-snap-type: x mandatory`, scrollbar hidden, and the selected tab scrolled into view on load.

### F.9 Time chip (`ShowtimeChip`)

The most important component.

```
┌───────────────┐   ┌───────────────┐   ┌───────────────┐   ┌──────────────┐
│ ● 7:15 PM   ↗ │   │ 9:45 PM     ↗ │   │ 12:15 AM    ↗ │   │ 6:20 PM      │
│ 3D · Hall 2   │   │ Urdu · Hall 4 │   │ Fri night ·H1 │   │ Screen 6     │
└───────────────┘   └───────────────┘   │ Sold out      │   └──────────────┘
 available           unknown (default)  └───────────────┘    no booking link
                                         sold out (red edge)
```

- **Size:** min 96px wide, min 52px tall, padding 8px 14px, radius 8px, `--raised` fill, 1px Slate edge (the fill plus the arrow and the time make it read as a control; see §I.5).
- **Line 1:** the PKT time, 16px, 700, tabular figures. Before it, an 8px green dot only for `available`.
- **Line 2 (12px, Muted):** format (when not 2D), language (when not "other"), hall, joined with " · ". For 00:00–04:59 PKT, "Fri night" (the previous day's short name) comes first (Δ10).
- **Line 3 (12px, 500), only for known non-available states:** "Sold out" in red; "Few seats left" in amber (Δ9).
- **External arrow ↗:** top-right, 12px, Muted, always visible on bookable chips (Δ11); White on hover.
- **States:**

| State | Look | Notes |
|---|---|---|
| Unknown seats (the common case) | No dot, no status words | **Identical to a chip from a cinema with no seat data.** Never greyed, never struck through, never red. |
| Available | Green dot before the time | The cinema's seat line carries "● Seats available" in words |
| Few seats left (`filling`) | Amber dot, "Few seats left" | Not produced at launch; designed so it can switch on |
| Sold out | Red 1px edge, "Sold out" | Still a link: seat data can be up to an hour old and the cinema's site is the source of truth |
| No booking link | Same shape, `--surface` fill, no arrow, no hover lift, not focusable | The card says "Book at the cinema." once if any chip lacks a link |
| Hover (pointer) | White edge, lifts 1px | |
| Active | Scale 0.98 | |
| Focus | 2px White ring, 2px offset | |
| Visited | No change | Times are not "read" content |

- **Accessible name:** "7:15 PM, Hall 2, seats available, 3D, book on Cinepax, opens in new tab". For a late show: "12:15 AM Saturday, late Friday night, Hall 1, …". Unknown seats add nothing.
- **Link:** `target="_blank" rel="noopener noreferrer"`. **[Req]** plan §9.3.

### F.10 Showtime card (one cinema's shows for one movie and day)

- **Content:** cinema name (h3, 18px, links to the cinema page), area (14px Muted), distance label when a location is known, the seat line (§F.11), the stale note when stale, Directions ↗ link; then the time chips (`<ul>`, wrapping, 8px gaps).
- **Layout:** from 1024px a two-column card (details 35%, times 65%, top-aligned); under 1024px stacked. **[Obs]** the report's split-row pattern (JustWatch, Showtimes.pk).
- **States:** normal; stale; all shows filtered out (the card is not rendered).
- **Freshness inside the card:** shown only when stale (the page heading area does not carry a per-cinema time on the movie page). This keeps the timestamp from repeating on every card. **[Rec]**

### F.11 Seat line (`SeatLine`) — the seat status indicator

One line per cinema (not a badge per chip), above or beside its chips:

| Situation | Text |
|---|---|
| Cinema has no seat data, or every show that day is `unknown` | "Seat status not available" |
| At least one show `available` | "● Seats available · Seat info as of 1:00 PM PKT" (the dot is the chip's legend) |
| Only sold-out or few-left shows known | "Seat info as of 1:00 PM PKT" |

Rules **[Req]** plan §10.6: `unknown` is never counted, shown or filtered as sold out; the as-of time is the newest `seats.asOf` of the known shows; the line is 14px, Muted, with "Seats available" in White.

### F.12 Distance label

- Text: "{2.4 km} · approx. straight-line distance"; under 1 km in 50m steps ("650 m · …"); 10 km and over rounded ("14 km · …").
- 14px, distance in White 600 tabular, the qualifier in Muted. **[Req]** the brief: every distance label says "approx. straight-line distance".
- Shown only when a location is known; never estimated from the city when the user has not chosen anything.

### F.13 Filters

- **Genre chips** (city pages): only genres playing that day, each with its count; "All" first. Toggle buttons with `aria-pressed`. 44px tall (Δ12). Lit when on.
- **Sort, Language, Format, Time** (`PillSelect`): native `<select>` styled as a pill with a visible label in front ("Sort", "Language"). Native, so keyboard and screen-reader behaviour is the platform's.
- **Phones:** genre chips scroll in one row; the selects go into the "Filters ({n})" bottom sheet with Apply and Clear all; the sheet traps focus and returns it to the button.
- **Empty result:** "No movies match these filters." + "Clear filters".

### F.14 Cinema card (city pages, Near me)

- **Content:** name (h3/h4), distance label when known, area, "{8} movies today" (or "No shows today" in Muted), stale note when stale; actions **View cinema** (secondary button) and **Directions ↗** (link).
- **Variant Near me:** adds the "Today's showtimes" disclosure (`<details>`; loads on open; text chips, no posters).
- **No:** monogram, picture, facilities, chain logo.

### F.15 Cinema list row (search results, Also showing)

Text-only row: name, area, city (only in any-city scope), chevron. 56px tall, the whole row one link.

### F.16 Notices

| Variant | Look | Use |
|---|---|---|
| Info (`.notice`) | Surface fill, Slate edge, Muted 14px | Booking reminder |
| Out of date | Amber tint fill, amber edge, amber text, `role="note"` | Page-level stale bar |
| Error | Surface fill, red 1px left edge (4px wide), White text, `role="alert"` only when caused by a user action | Load failures with a Try again button |

### F.17 Skeletons

Poster grid (2:3 blocks + two bars), showtime card (title bar, line bar, four 52px chips), list rows (48px square + bar). Fill: Surface. Pulse: opacity 1 → 0.6 → 1 over 1.6s; none with reduced motion.

### F.18 Buttons and links

| Variant | Look | Use |
|---|---|---|
| Primary (`.btn-primary`) | White fill, Obsidian text; hover Silver | One per view: Showtimes, Use my location, Directions, Try again |
| Secondary (`.btn-secondary`) | Surface fill, Control border, White text | View cinema, Choose a city |
| Ghost (`.btn-ghost`) | No fill, Control border | Quiet actions |
| Text link | Silver, underline at 40% (full on hover) | Running text |
| External link | Adds ↗ after the text, "opens in new tab" in the accessible name | Directions, cinema website, trailer |

All: 44px minimum height, 16px horizontal padding, 14px/600 text, radius 8px. Hover lifts 1px (transform only); active scales to 0.98; disabled 45% opacity, `cursor: not-allowed`, no lift.

### F.19 Hero (`Hero`)

Owner-defined (Figma Q4); this spec keeps it and fixes only the image rules:

- 5 slides max, 7s each, cross-fade (opacity, `--motion-slow`).
- Holds on hover, focus within, hidden tab; no autoplay with reduced motion; swipe; Previous/Next (44px circles, at the screen edges from 1024px, under the copy on phones); "01 — 05" counter.
- Hidden slides are `inert`.
- Images: §E.1 and §M U3.
- The first poster row of the grid must start within the first screen at 1280×800 and at 390×844 (live: 731px and 662px).

### F.20 Footer

§D.4.

---

## G. Interaction and behaviour

### G.1 First visit

1. Visitor opens `/`. The server HTML has the hero, the location bar and the grid for today in all cities.
2. Nothing asks for location. The nav reads "All cities".
3. Nothing is written to storage.

A visitor who arrives on `/lahore` or a movie page sees that page's scope; the nav reflects it (§G.2).

### G.2 Choosing a city (the one selector)

What the nav shows as the current scope:

| Page | Scope shown in the nav |
|---|---|
| `/` | All cities (always; a saved city is offered by the location bar's button, never applied silently) |
| `/{city}` | That city |
| `/movies/[slug]` | `?city=` if present, else the saved city, else All cities |
| `/search`, `/near-me` | The saved city, else All cities |
| `/cinemas/[id]`, `/status`, `/about`, `/privacy`, `/terms`, 404 | The saved city, else All cities |

What choosing does (Δ5):

| Page | Choose a city | Choose All cities |
|---|---|---|
| `/`, `/{city}`, `/cinemas/[id]`, `/status`, `/about`, `/privacy`, `/terms`, 404 | Save it; go to `/{city}` | Forget the saved city; go to `/` |
| `/movies/[slug]` | Save it; set `?city=` (replace, not push); showtimes reload for that city; focus moves to the Showtimes heading | Forget; remove `?city=`; show all cities grouped |
| `/search` | Save it; re-run the current query in that scope | Forget; re-run in any city |
| `/near-me` | Save it; measure from that city's centre (unless a GPS point exists) | Forget; back to the "before" state |

A saved choice is never a silent redirect: opening `/karachi` with Lahore saved stays on Karachi.

### G.3 Use my location (explicit only)

1. The user presses "Use my location" (nav city menu, or the Near me panel).
2. The browser asks for permission (`navigator.geolocation.getCurrentPosition`, 10s timeout). The control shows "Finding your location…".
3. **Granted:** the point is kept in memory and `localStorage`. The nearest city by haversine distance to the city centres becomes the scope. Then the same rules as §G.2 apply (home and city pages go to the nearest city; movie, search and near-me pages re-scope in place). Distances appear wherever cinemas are listed.
4. **Denied / timeout / unavailable:** the user stays on the page; the menu (or panel) shows the message (§K.2) and keeps the city list in focus. Nothing else changes.
5. **Never:** a request on page load, an IP-based lookup, or coordinates in any URL, header or body. The website uses the full cinema list and computes distances locally; `/cinemas/nearby` is not called by the website. **[Req]** plan §3.2, §12.4 (P3-12 asserts it).
6. **Forget:** "Forget my location" on Near me, or choosing "All cities", clears the stored point.

### G.4 Searching

1. `/` key or the Search pill or tab opens the nav field; typing filters already-loaded movies and cinemas in the current scope; if nothing local matches after a 300ms pause, one API call (`/search?q=`).
2. Enter (or "See all results") goes to `/search?q=…`.
3. On `/search`, submitting updates `?q=`, calls the API once and shows both columns.

### G.5 Opening movie details

From a card, the hero or search: go to `/movies/{slug}?city={scope}` (no `?city` on All cities). On `/movies` the link carries the day (`&date=`) when it is not the page's default. A movie or cinema page's links carry the day on show unless it is today and nobody picked it, so a page that moved to tomorrow by itself carries tomorrow. The server's HTML keeps these links clean; only the hero carries a rolled day there. The header paints from the server HTML; showtimes load for the scope and today (or the day carried in `?date=`).

### G.6 Browsing a cinema's showtimes

From a showtime card's name, a cinema card or search: `/cinemas/{id}`, with `?date=` when the page shows another day. A movie opened from here takes the cinema's city and the day on show (owner, 2026-12-31). The day tabs change the programme in place (`?date=`), scrolled position kept.

### G.7 Changing dates

Selecting a day tab:

- updates `?date=` with `replace` (the back button leaves the page rather than stepping through days);
- keeps the current filters;
- shows the loading treatment in §E.1;
- announces "{Wednesday 16 December}: {N} movies" (or "…showtimes at {N} cinemas") in a polite live region when the result arrives.

### G.8 Handling unknown seat status

- A cinema without seat support, or with all shows `unknown`: no dot, no words on the chips, "Seat status not available" in the seat line.
- A cinema with some shows known and some unknown: dots or words only on the known ones; the unknown ones look like plain chips.
- There is **no "available seats only" filter** until it can exclude `unknown` without implying those shows are full. **[Rec]** If one is added, its label must be "Shows with seats confirmed available" and the empty state must say that other shows may still have seats.

### G.9 Opening a booking link

- The chip opens the cinema's page in a new tab (`noopener noreferrer`). The chip's accessible name says whose site and "opens in new tab"; the ↗ shows it visually.
- The booking reminder above each list sets expectations: "Times come from each cinema's website. Confirm when you book."
- A chip without a booking URL is not a link (§F.9).

### G.10 State matrix for interactive elements

| State | Visual rule |
|---|---|
| Hover (pointer only, `@media (hover: hover)`) | Border or text to White; buttons and chips lift 1px; posters zoom 1.035 |
| Focus visible | 2px solid White outline, 2px offset; appears instantly (not transitioned); never removed |
| Active | Scale 0.98 |
| Selected / pressed / current | Lit state (White fill, Obsidian text) for tabs and chips; `--current-fill` for nav tabs |
| Disabled | 45% opacity, no hover, `aria-disabled` or `disabled` |
| Loading | Control text changes ("Finding your location…"), disabled; region `aria-busy="true"` |
| Error | Message in words near the control, with the next action |

---

## H. Responsive design

| Element | Phone (<640) | Tablet (768–1023) | Desktop (≥1024) |
|---|---|---|---|
| Nav | Top capsule (wordmark, city, More) + bottom tab bar | Same until 900px, then one capsule | One capsule with tabs and Search pill |
| Hero | Up behind the nav, 16px text inset; arrows under the copy; w640 backdrop copy | 40px text inset; side scrim; w780 | `min-height: clamp(420px, 52vh, 640px)`; arrows at screen edges; w1280/w1920 |
| Location bar | Stacked; saved-city button full width | Inline | Inline |
| Day tabs | One scrolling row, snap | One row (fits) | One row, filters beside it |
| Genre chips | One scrolling row | Wrap | Wrap on their own row |
| Selects | In the Filters sheet | Inline | Inline |
| Poster grid | 2 columns | 3 columns | 4 (1024) / 5 (1280) / 6 (1536) |
| Showtime card | Stacked: details, then chips wrapping 2–3 per row | Stacked | Details left 35%, chips right 65% |
| Movie header | Poster 128px left of title; synopsis clamped to 4 lines | Poster 200px | Poster 200–240px; synopsis full |
| Cinema cards | 1 column | 2 columns | 3 columns |
| Near me results | 1 column | 1 column | 2 columns |
| Search results | Stacked (movies, then cinemas) | Stacked | Side by side |
| Status table | Scrolls sideways, sticky first column | Scrolls if needed | Fits |
| About / Privacy | 1 column | 1 column | 2 columns |
| Footer | Stacked groups | 3 columns | 3 columns |

Rules:

- Nothing important hides on phones: every filter, day and time is reachable. What moves is placement (into the sheet, into a scrolling row).
- Horizontal scrolling rows show a partial next item at the edge (the row has 16px side padding that scrolls with it), so they look scrollable.
- Text never shrinks below 12px; times never below 16px.
- At 200% zoom (and 320px width) the page reflows to one column without horizontal page scrolling (except the status table's own scroller).

---

## I. Accessibility

The site has an axe check in its Playwright suite. **This spec does not claim WCAG conformance**; conformance needs the tests in §I.9 on the built pages.

### I.1 Keyboard

- Tab order follows reading order: skip link, nav, main, footer.
- Everything operable by mouse is operable by keyboard: popovers (Enter/Space to open, arrows inside, Escape to close), the hero (Previous/Next buttons, focus holds the slideshow), disclosures (`<details>`), the Filters sheet and city sheet (`<dialog>` with focus trapped and returned).
- `/` opens search, except in text fields or with a dialog open.

### I.2 Focus

2px White outline, 2px offset, on every focusable element (`:focus-visible`); never removed or transitioned. Focus moves on purpose only: into an opened dialog or popover, to the Showtimes heading after an in-place city change, back to the trigger on close.

### I.3 Headings and landmarks

- One `<h1>` per page (the location bar on city pages, the title elsewhere); h2 per section; h3 for city groups and showtime cards; h4 for cards inside city groups.
- Landmarks: `header` (nav), `nav` (Primary, Sections, Date), `main`, `footer`. Repeated navs have distinct labels.

### I.4 Labels and names

- Every form control has a visible label except the nav search, which has `aria-label="Search movies or cinemas"`.
- Icon-only buttons: "More", "Close search", "Clear search", "Previous movie", "Next movie", "Close".
- Links that open a new tab add "opens in new tab" to their accessible name.
- The poster `alt` is "Poster: {Title}"; the placeholder is `role="img"` with "{Title} (no poster)".

### I.5 Contrast

- Text: the pairs in §B.1.2; anything over imagery is tested in the browser (§B.1.3).
- Non-text: every control boundary uses `--control` (Muted, ≥5.31:1 on all surfaces) **or** is identified by its fill plus content. Exception to check: the time chip uses a Slate edge (1.78:1) with a Graphite fill (1.40:1). It is identified by its large bold time and the ↗ arrow, not its edge. WCAG 1.4.11 does not require a visible boundary when the control is identified by its text. Confirm with an accessibility review and, if challenged, switch the chip edge to `--control` (A5).

### I.6 Status without colour

- Seat states: words ("Seats available" in the seat line, "Sold out", "Few seats left" on the chip) plus colour plus the accessible name. The green dot is defined in words in the same card's seat line.
- Source health on `/status`: words first, colour second.
- Selected day or filter: lit fill **and** `aria-pressed`/`aria-current`, not colour alone.

### I.7 Reduced motion

With `prefers-reduced-motion: reduce`: all `--motion-*` durations become 1ms; the hero does not auto-advance; skeletons do not pulse; smooth scrolling is off; poster hover zoom is off.

### I.8 Live feedback

- Loading regions: `role="status"` with a hidden label; `aria-busy` on the region being replaced.
- Results after a change of day, filter or city: one polite announcement with the count.
- Location progress and failure: polite live region in the menu or panel.
- Load errors after a user action: `role="alert"`; on initial load: a plain notice (no alert on page open).

### I.9 Tests needed before claiming anything

1. axe on every route, as today, plus the new skip link.
2. Manual keyboard pass of each flow in §G.
3. Screen-reader pass (NVDA + Firefox on Windows, TalkBack + Chrome on Android, the likeliest local setups) of the time chip names and the seat line.
4. Contrast of the capsule and hero text over the brightest live backdrops.
5. 200% zoom and 320px width.

---

## J. Motion and transitions

Only these move. Everything animates `opacity`, `transform`, colours or `clip-path`; never width, height or layout.

| What | How | Duration / easing |
|---|---|---|
| Control colour changes (hover) | colour, border colour | `--motion-fast` (160ms), `--motion-ease` |
| Hover lift (pointer devices only, owner 2026-12-17) | buttons, day pills and time pills `translateY(-2px)`, chips `-1px`, with a soft shadow (`--lift-shadow`); the light/current ones glow (`--lift-glow`). Never the hero's Showtimes pill, the nav (search opening moves it) or a disabled control | `--motion-fast` |
| Press | `scale(0.98)` | `--motion-fast` |
| Card and row hover | movie card poster rises 4px with a deep shadow; cinema-card poster rises 4px and scales 1.02; /cinemas row name and every-date list label slide 3–4px right; ↗ moves 2px up-right; title underlines fade in; footer link underlines grow from the left (background-size, the one non-transform exception) | `--motion-base`, posters `--motion-slow` |
| Nav current-tab fill | one fill slides between the tabs (`::before`, `:has()` on `aria-current`) | `--motion-slow` |
| Poster hover zoom | `scale(1.035)` inside the frame | `--motion-slow` (380ms) |
| Nav search open (≥900px) | capsule and field `clip-path` from the pill outward; items slide sideways | 280ms open (`--motion-ease`), 200ms close (ease-out). Panel: 200ms in (opacity, translateY(-6px) scale(.98)), 150ms out (translateY(-4px)); its height eases over 200ms and the content crossfades over 150ms |
| Nav search open (<900px) | field grows over the capsule with `clip-path` | `--motion-base` (240ms) |
| Popover / sheet open | opacity 0→1 and `translateY(4px)`→0 (sheet: from 100%) | `--motion-base` |
| Hero slide change | cross-fade | `--motion-slow` |
| Day change (grid) | old content to 50% opacity, new content fades in | `--motion-fast` |
| Skeleton pulse | opacity 1 → 0.6 | 1.6s loop |
| Focus ring | none (instant) | — |

No scroll-triggered animation, parallax, staggered card entrances or animated counters.

---

## K. Content and UI writing

### K.1 Tone and terms

- Plain, short English; second person; no exclamation marks; no slang or puns ("That reel isn't in our projector" is not used).
- Times: "7:15 PM" (capital AM/PM, no leading zero), always PKT. Dates: "Wed 16" in tabs, "Wed, 16 Dec" in sentences, "Wednesday 16 December" in announcements.
- Use these words consistently:

| Use | Not |
|---|---|
| showtime(s), show | session, screening, slot |
| cinema | theatre, venue, multiplex |
| movie | film, title |
| hall (as published: "Hall 2", "Screen 6") | auditorium |
| All cities | Pakistan, nationwide |
| Book on {Cinepax} | Buy tickets, Book now |
| Seat status not available | Unknown, N/A |
| as of / Latest update | Verified, Live |

### K.2 Location

| Situation | Text |
|---|---|
| Menu action | Use my location |
| In progress | Finding your location… |
| Denied | Location permission was denied. Choose a city from the list. |
| Timed out | Finding your location took too long. Choose a city from the list. |
| Unavailable | Your location isn't available on this device. Choose a city from the list. |
| Near me intro | Find the cinemas closest to you. Your browser will ask for permission first. |
| Privacy line | Your location stays on this device. Distances are worked out in your browser and never sent to our servers. |
| Located caption | Nearest first, from your location. / Nearest first, from the centre of Lahore. |
| Saved city shortcut | Show Lahore, your saved city |
| Forget | Forget my location |
| Distance | 2.4 km · approx. straight-line distance |

### K.3 Empty showtimes

- "No showtimes are listed for Wed 16 yet. Cinemas publish their schedules at different times, so later days can fill in."
- "No more shows today, so this is tomorrow's list."
- "No showtimes for this movie today in Lahore." / "Showing in Karachi and Islamabad."
- "Cinepax Packages Mall has no showtimes listed for Wed 16."
- "No shows match these filters."

### K.4 Freshness and seats

| Where | Text | Source |
|---|---|---|
| Page (city, home) | Latest update 7:08 PM PKT | `meta.dataAsOf`, the newest successful scrape among the page's cinemas, so it is a maximum, hence "Latest" |
| One cinema | Showtimes as of 7:08 PM PKT | that cinema's `lastScrapedAt` |
| Stale cinema | Last updated Mon, 7 Dec, 9:10 AM PKT. Times may have changed, so check the cinema's website. | same, after 6 hours |
| Stale page | Showtimes may be out of date. Last updated Mon, 7 Dec, 9:10 AM PKT. | every cinema stale |
| Seats | Seat info as of 1:00 PM PKT | newest `seats.asOf` |
| No seats | Seat status not available | — |
| Booking reminder | Times come from each cinema's website. Confirm when you book. | — |

Never shown: `meta.generatedAt` (the API's build time, not data age).

### K.5 Search

- Label: "Movie or cinema in Lahore" / "Movie or cinema, in any city".
- Results headings: "Movies (3)", "Cinemas (2)".
- Too short: "Type at least 2 letters."
- None: "Nothing matches "dun" in Lahore. Check the spelling, or browse what's showing in Lahore."

### K.6 Errors and loading

- "Couldn't load showtimes. Try again" / "Couldn't load cinemas. Try again" / "Search isn't working right now. Try again"
- "Something went wrong" / "This part of the page couldn't be shown. Showtimes are usually back after a retry."
- Screen-reader loading labels: "Loading showtimes…", "Loading cinemas…", "Searching…". No visible "Loading…" text without a skeleton.

---

## L. Implementation guidance

### L.1 Stack and boundaries

- Next.js App Router, Tailwind v4, TanStack Query, all as in `web/package.json`. **No new dependencies** for anything in this spec: dialogs are native `<dialog>`, disclosures are `<details>`, scroll rows are CSS `scroll-snap`, animation is CSS transitions and the Web Animations API already used in `SiteNav`.
- Landing-page JS stays under 200 KB gzipped (plan §3.2). The last recorded figure (179,595 B, ui.md §0) leaves about 20 KB; re-measure before and after each PR that adds client code.

### L.2 Component boundaries

| Concern | Where |
|---|---|
| Location state (status, point, city, save, forget, request) | `features/location/LocationProvider` only. No component calls `navigator.geolocation` directly. |
| The city menu | `SiteNav` only. Expose `openCityMenu()` through the location context (or a small event) so Near me and empty states can open it; delete the movie page's `CityPicker` usage (Δ2), and `CityPicker.tsx` if nothing else uses it. |
| Scope of a page | One helper `pageScope(pathname, searchParams, saved)` that returns the city or null per §G.2, used by the nav and by the pages, so the nav and the content can never disagree. |
| Times and dates | `lib/time.ts` (PKT formatting; add `lateNightOf(iso)` for Δ10). |
| Freshness copy | `lib/time.ts` (`asOfLabel`) and `StaleNote`; add `latestUpdateLabel` for Δ8. |
| Seat rendering | `ShowtimeChip` + `SeatLine` only. No other component reads `seats.status`. |
| Images | `lib/images.ts` is the only file that builds URLs or reads `NEXT_PUBLIC_IMAGE_BASE`; `Poster`, `BackdropPicture` and `DetailBackdrop` are the only `<img>` producers. |
| Server vs client | The hero, location bar, movie header and cinema header stay server-rendered outside Suspense boundaries (they are LCP candidates); filters, day changes and showtimes are client. |

### L.3 Tokens

- Use role tokens through Tailwind (`bg-surface`, `text-muted`, `border-control`) or `var(--role)` in `globals.css`. Raw `--steel-*` values only inside `globals.css` role definitions and the badge-on-poster rule.
- No hex values in components. No new colour without a status meaning.

### L.4 Responsive rules

- Mobile-first Tailwind breakpoints (`sm`, `md`, `lg`, `xl`, `2xl`) plus the 900px nav query in CSS.
- Use container-independent media queries only; no JavaScript layout measurement except the nav search animation and the search panel height.
- Touch targets: `min-height: var(--touch-min)` on buttons, chips, selects, tabs and menu rows.

### L.5 Images

- Every page must stay within its budget (plan §11.3.4); the existing `e2e/images.spec.ts` checks it. Keep the check counting posters **and** backdrops.
- `NEXT_PUBLIC_IMAGES_ENABLED=false` → `posterUrl` and `backdropUrl` return null → placeholders, zero image requests, and no `preconnect` to the Worker (already so in `layout.tsx`).
- `fetchpriority="high"`: only the `/movies/[slug]` hero poster (Δ7). Remove it from `Hero` (first slide), `MovieGrid` (`lcp`), and `DetailBackdrop` in the same PR that measures the effect (U3).
- No `<link rel="preload">` for images except the movie hero poster; no prefetching of off-screen posters; route prefetching must not fetch images.
- Never `next/image`.

### L.6 Accessibility

- Keep the axe check green on every route; add a test that the first Tab focuses the skip link and that activating it moves focus to `main`.
- Unit tests for: the late-night label boundary (04:59 vs 05:00 PKT), the seat line for all-unknown, mixed and all-known days, and the scope rules in §G.2.
- The existing P3-12 test (no coordinates in any request) must cover the in-place city change and the Near me flow.

### L.7 Data dependencies to verify

| Need | Status |
|---|---|
| `/movies` without `city` (All cities) | Exists (PR 2c) |
| Per-cinema `lastScrapedAt`, `seatsEnabled` | In `/cinemas` (types.ts) |
| Hall, format, language per showtime | Exists |
| "Showing in Karachi and Islamabad" on an empty movie day (§E.3) | Possible with one all-cities `/movies/:slug/showtimes` request; only in that state |
| Seat info column on `/status` (Δ16) | Join `/status` rows with `/cinemas` `seatsEnabled` in the page; no API change |
| Days that have shows (for day tabs) | **Does not exist.** Not designed in (Q4) |
| Cinema area field | **Does not exist.** Area = first part of the address (`lib/area.ts`) |
| Coming soon | `GET /api/v1/coming-soon`; the movie page: `announced` (M34) |
| City-wide sessions | **Do not exist; deferred by the owner** (the city pages' short list, M32, uses `cinemas/:id/showtimes`) |

### L.8 Suggested PR order

1. Tokens and a11y basics: Δ1, Δ12, Δ13, Δ14, Δ15.
2. Location system: Δ2–Δ6 with the `pageScope` helper and `openCityMenu`.
3. Showtime details: Δ9, Δ10, Δ11, Δ8 copy.
4. Image priority: Δ7, with before/after Lighthouse in both throttling modes (see `docs/performance.md` method).
5. Status column: Δ16.

Each PR: vitest, Playwright with axe, Lighthouse within budgets, the real-backend e2e run (`E2E_API_ORIGIN=https://moviespk-api.vercel.app`), and screenshots at 1280 and 390.

---

## M. Decisions, assumptions and open questions

### M.1 Confirmed requirements (not open)

- All cities on `/` by default; one city selector; location only on click; coordinates never sent; distances labelled approximate straight-line (§0.3).
- Dark theme only (owner 2026-12-07).
- Seat vocabulary `available | filling | sold_out | unknown`; unknown never sold out; "Seat status not available" per cinema; "as of HH:MM PKT" (plan §10.6, §9.3).
- Image budget: 18 max per page view; per-page limits; kill switch means zero requests; no `next/image`; Worker on `workers.dev`; no public bucket, no custom image domain (plan §11.3, OD9, OD10).
- `fetchpriority="high"` only on the movie hero poster (plan §11.3.4; brief).
- Owner design decisions: steel grey only, Manrope, capsule nav, no logo yet, no ratings, genre chips, 5-slide hero with backdrops, movie backdrop ≥1600px, deferred features out (Figma plan).

### M.2 Design recommendations made here

Δ1, Δ3–Δ6, Δ9–Δ16 in §0.4; the poster hairline (§B.7); time-of-day filter as the answer to dense schedules (§E.3); per-cinema freshness only when stale on the movie page (§F.10); no "seats available" filter (§G.8); the "Showing in …" line in the movie empty state (§E.3).

### M.3 Assumptions

| # | Assumption | How to check |
|---|---|---|
| A1 | Research observations are accurate as reported | They were not re-inspected; none of this spec's requirements depend on them alone |
| A2 | Manrope's Latin subset includes tabular figures | Inspect the built font (`tnum` in its GSUB table) or compare digit widths in the browser |
| A3 | Certifications arrive in a form fit to show as-is | Review the distinct values in the database |
| A4 | The Vercel hosting sentence on `/privacy` is accurate | Check Vercel's current privacy documentation |
| A5 | The time chip's low-contrast edge is acceptable under WCAG 1.4.11 because the chip is identified by its text | Accessibility review; fallback is the `--control` edge |

### M.4 Unresolved questions for the owner

| # | Question | Default in this spec |
|---|---|---|
| Q1 | Should the site ever have a brand accent (the research's amber)? If yes, `filling` needs another hue, since the two amber values are 1.29:1 apart. | No accent |
| Q2 | Accept "Few seats left" instead of "Filling fast"? | "Few seats left" |
| Q3 | Accept "Fri night" on post-midnight chips, alongside the existing midnight line? | Yes |
| Q4 | Should the API return the days that have shows, so day tabs can say "No shows"? (an API change) | Not designed in |
| Q5 | Update plan.md §9.3 ("default city Lahore"), Q2 and architecture A7 to match the 2026-12-14 correction? | This spec follows the correction; the plan text is stale |
| Q6 | Mark `ui.md` as superseded by this file? | This file says it replaces ui.md for new work |

### M.5 Conflicts found in the sources and how they were handled

| # | Conflict | Handling |
|---|---|---|
| C1 | plan.md §9.3 and Q2 (default Lahore) vs the owner's All cities decision (PR 2c, architecture §9 route table) and the 2026-12-14 correction | Correction wins (§0.3); Q5 |
| C2 | The research report says `architecture.md` wanted a city-gated homepage and `plan.md` a national one. It is the other way round: architecture line 740 says All cities, plan §9.3 says Lahore | Not carried forward; recorded here |
| C3 | Research: amber accent; owner: steel grey only, no brand accent | Owner wins; Q1 |
| C4 | Research: Plus Jakarta Sans; owner: Manrope (measured) | Owner wins |
| C5 | Research: no hero, no backdrops; owner: backdrop hero and movie backdrop | Owner wins; LCP risk in U3 |
| C6 | Research: Coming soon (built later: M34), city pills with counts, chain strip, By movie/By cinema toggle | Rejected: owner's deferred list, no data, or a second location selector |
| C7 | Research: "Verified 12m ago" relative times | Rejected: absolute PKT times survive ISR caching |
| C8 | Research privacy wording about Cloudflare edge processing of all requests | Rejected as inaccurate; §E.9 |
| C9 | Research: 18-hour stale threshold; live: 6 hours | Live 6 hours kept (a stricter warning is safer) |
| C10 | Plan §11.3.4 and the brief (high priority only on the movie hero poster) vs live code (hero backdrop, first grid poster, movie backdrop) | Spec follows the requirement (Δ7); U3 |
| C11 | Live UI repeats location (movie page picker, Sort by distance prompt, Near me city list) vs the correction | Δ2–Δ4 |
| C12 | Research contrast figures vs computed values | Computed values used (§B.1.2) |

### M.6 Unresolved risks

| # | Risk | Note |
|---|---|---|
| U1 | Production LCP is above target: audit F-007 measured 3.4s (2026-12-12), and the audit's three-run median on `/` was 2.8s. The LCP element is the hero's first backdrop. | The F-007 notes point to hydration work as the next step, not image bytes |
| U2 | The JS budget headroom (about 20 KB at the last record) is small for Δ2–Δ5 | Δ2 and Δ4 remove code; measure each PR |
| U3 | Removing `fetchpriority="high"` from the hero backdrop (Δ7) may raise LCP further; keeping it breaks plan §11.3.4 and the brief. Also, the hero loads slides 2–5's backdrops after page load, which is close to the "no off-screen prefetch" rule's intent although the rule names posters | Measure with and without (both throttling modes). If LCP regresses, the owner decides between amending §11.3.4 for the hero backdrop and a lighter hero (the research's backdrop-free direction). Until then, consider loading only the next slide's backdrop when the current slide starts. |

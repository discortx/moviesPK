# Web routes, UI and browser helpers

Next discovers app pages by directory. Components and feature helpers ship through their importers. Removing a page removes its route. Changes to a shared helper can affect every importer. The two e2e pages are gated. Generated art comes from the footer script. See [website](../05-frontend-and-website.md).

[Reading key and cross-reference limits](README.md) · 140 paths

### [`web/.prettierignore`](../../../web/.prettierignore)

Paths excluded from automated formatting.

### [`web/.prettierrc.json`](../../../web/.prettierrc.json)

Style settings checked in CI by Prettier.

### [`web/eslint.config.mjs`](../../../web/eslint.config.mjs)

Next lint settings for npm run lint.

### [`web/lighthouserc.json`](../../../web/lighthouserc.json)

Lighthouse page collection and audit thresholds.

### [`web/next-env.d.ts`](../../../web/next-env.d.ts)

Generated Next type references for TypeScript.

### [`web/next.config.ts`](../../../web/next.config.ts)

HTTP headers, locale routing, image policy, API forwarder and CSS loader.

Definitions include `contentSecurityPolicy`.

Uses `web/src/lib/locale.ts`.

Referenced by `web/test/headers.test.ts`, `web/test/locale.test.tsx`.

### [`web/package-lock.json`](../../../web/package-lock.json)

Generated npm dependency tree and integrity information used by npm ci.

### [`web/package.json`](../../../web/package.json)

npm entry points, package identity and dependency ranges for this directory.

Referenced by `scripts/audit_listing_seats.mjs`.

### [`web/playwright.config.ts`](../../../web/playwright.config.ts)

Browser projects, test server and CI retry policy.

### [`web/scripts/wadi-footer/ridge.svg`](../../../web/scripts/wadi-footer/ridge.svg)

Visual identity or attribution artwork for ridge.svg

### [`web/scripts/wadi-footer/wadi-mark.mjs`](../../../web/scripts/wadi-footer/wadi-mark.mjs)

Wadi footer mark generator (GR-UI-7).

Definitions include `loadFont`, `gposKerning`, `wordPath`, `pathPoints`, `ridgeFromSvg`, `compactPath`, `polyline`, `build`, `markSvg`, `previewSvg`, `toModule`, `MARK_NAME`, `MARK_SRC`, `MARK_WIDTH`, `MARK_HEIGHT`.

### [`web/src/app/[locale]/[city]/page.tsx`](../../../web/src/app/%5Blocale%5D/%5Bcity%5D/page.tsx)

Next route for city page.

Definitions include `revalidate`, `generateStaticParams`, `generateMetadata`, `CityPage`.

Uses `web/src/lib/locale.ts`, `web/src/lib/seo.ts`, `web/src/messages/index.ts`, `web/src/messages/format.ts`, `web/src/components/CityView.tsx`, `web/src/lib/cities.ts`.

Referenced by `web/test/city.test.tsx`.

### [`web/src/app/[locale]/about/page.tsx`](../../../web/src/app/%5Blocale%5D/about/page.tsx)

Next route for about page. /about (design.md §E.8 and §0.6, M24 · plan §9.3, OD8 "contact and data removal"): ISR 3600 s, for the list of cities and cinemas covered (without it, the rest of the page still renders).

Definitions include `revalidate`, `generateMetadata`, `AboutPage`.

Uses `web/src/lib/locale.ts`, `web/src/lib/seo.ts`, `web/src/messages/index.ts`, `web/src/messages/format.ts`, `web/src/components/LocaleLink.tsx`, `web/src/components/SiteFooter.tsx`, `web/src/components/PageHeader.tsx`, `web/src/components/TmdbLogo.tsx`, `web/src/lib/api.ts`, `web/src/lib/cities.ts`, `web/src/lib/site.ts`, `web/src/lib/types.ts`, `web/src/lib/wadi.ts`.

Referenced by `web/test/info-pages.test.tsx`.

### [`web/src/app/[locale]/cinemas/[id]/page.tsx`](../../../web/src/app/%5Blocale%5D/cinemas/%5Bid%5D/page.tsx)

Next route for cinemas/id page. Cinema page (plan §9.3, P3-08 · ui.md §4.4 · figma-redesign-plan.md, PR 5): ISR 300 s.

Definitions include `revalidate`, `Icon`, `loadCinema`, `generateMetadata`, `CinemaPage`.

Uses `web/src/lib/locale.ts`, `web/src/messages/index.ts`, `web/src/messages/format.ts`, `web/src/components/CinemaShowtimes.tsx`, `web/src/components/JsonLdScript.tsx`, `web/src/components/CinemaFlight.tsx`, `web/src/components/Skeleton.tsx`, `web/src/components/StaleNote.tsx`, `web/src/lib/api.ts`, `web/src/lib/maps.ts`, `web/src/lib/seo.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`, `web/src/lib/chainLogos.ts`, `web/src/lib/site.ts`.

Referenced by `web/test/cinema.test.tsx`.

### [`web/src/app/[locale]/cinemas/page.tsx`](../../../web/src/app/%5Blocale%5D/cinemas/page.tsx)

Next route for cinemas page. /cinemas (design.md §0.6): every cinema the site lists, for browsing and for "near me" (/near-me redirects here with ?near=1).

Definitions include `revalidate`, `generateMetadata`, `CinemasPage`.

Uses `web/src/lib/locale.ts`, `web/src/lib/seo.ts`, `web/src/messages/index.ts`, `web/src/components/CinemasDirectory.tsx`, `web/src/components/PageHeader.tsx`, `web/src/lib/api.ts`, `web/src/lib/site.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`.

Referenced by `web/test/cinema.test.tsx`.

### [`web/src/app/[locale]/e2e/error-boundary/page.tsx`](../../../web/src/app/%5Blocale%5D/e2e/error-boundary/page.tsx)

Next route for e2e/error-boundary page. Test-only route for the error-boundary E2E spec (plan P3-04: "a forced render error shows the error page").

Definitions include `dynamic`, `ForcedError`.

### [`web/src/app/[locale]/e2e/tokens/page.tsx`](../../../web/src/app/%5Blocale%5D/e2e/tokens/page.tsx)

Next route for e2e/tokens page.

Definitions include `dynamic`, `Controls`, `Tokens`.

Uses `web/src/components/LocaleLink.tsx`, `web/src/components/SeatLine.tsx`, `web/src/components/ShowtimeChip.tsx`, `web/src/lib/types.ts`.

### [`web/src/app/[locale]/error.tsx`](../../../web/src/app/%5Blocale%5D/error.tsx)

Route error boundary (plan §9.3, P3-04): the page-shell styling, "Try again" and a link home.

Definitions include `RouteError`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/components/LocaleLink.tsx`, `web/src/components/PageHeader.tsx`, `web/src/lib/site.ts`.

### [`web/src/app/[locale]/layout.tsx`](../../../web/src/app/%5Blocale%5D/layout.tsx)

Both languages are built ahead · Urdu only where it is on (lib/locale.ts).

Definitions include `generateMetadata`, `viewport`, `generateStaticParams`, `RootLayout`.

Uses `web/src/components/EnterPace.tsx`, `web/src/components/HistoryTransition.tsx`, `web/src/components/Intro.tsx`, `web/src/components/LanguageScript.tsx`, `web/src/components/LiveOnLoad.tsx`, `web/src/components/Providers.tsx`, `web/src/components/SiteFooter.tsx`, `web/src/components/SiteHeader.tsx`, `web/src/features/locale/LocaleProvider.tsx`, `web/src/features/location/LocationProvider.tsx`, `web/src/features/location/PageScope.tsx`, `web/src/lib/cities.ts`, `web/src/lib/images.ts`, `web/src/lib/seo.ts`, `web/src/lib/locale.ts`, `web/src/messages/index.ts`, `web/src/lib/site.ts`, `web/src/app/globals.css`.

- `generateStaticParams` — Both languages are built ahead · Urdu only where it is on (lib/locale.ts).

### [`web/src/app/[locale]/missing/page.tsx`](../../../web/src/app/%5Blocale%5D/missing/page.tsx)

Next route for missing page. Every address the site does not have is mapped here (lib/locale.ts), so the 404 is one static page per language.

Definitions include `Throw404`, `Missing`.

Uses `web/src/app/[locale]/not-found.tsx`.

### [`web/src/app/[locale]/movies/[slug]/not-found.tsx`](../../../web/src/app/%5Blocale%5D/movies/%5Bslug%5D/not-found.tsx)

A movie that is not (or no longer) in the catalogue (ui.md §5.3): HTTP 404, not indexed, no posters.

Definitions include `generateMetadata`, `MovieNotFound`.

Uses `web/src/components/MovieGone.tsx`, `web/src/lib/locale.ts`, `web/src/messages/index.ts`.

### [`web/src/app/[locale]/movies/[slug]/page.tsx`](../../../web/src/app/%5Blocale%5D/movies/%5Bslug%5D/page.tsx)

Next route for movies/slug page. Movie details (plan §9.3, P3-07 · design.md §0.6, M10 and M20): ISR 300 s.

Definitions include `revalidate`, `loadMovie`, `generateMetadata`, `loadShowtimes`, `MoviePage`.

Uses `web/src/lib/locale.ts`, `web/src/messages/index.ts`, `web/src/messages/format.ts`, `web/src/components/DetailBackdrop.tsx`, `web/src/components/JsonLdScript.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/features/movies/facts.ts`, `web/src/components/MovieHeroActions.tsx`, `web/src/components/Poster.tsx`, `web/src/features/movies/filters.ts`, `web/src/features/movies/hero.ts`, `web/src/lib/api.ts`, `web/src/lib/images.ts`, `web/src/lib/seo.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`, `web/src/lib/site.ts`.

Referenced by `web/test/movie.test.tsx`, `web/test/seo.test.tsx`.

- `HERO_POSTER_SIZES` — The header poster's width on screen (and so the file the browser picks for it).
- `SYNOPSIS_FOLD` — A synopsis longer than this gets "More" (about three lines on a phone).
- `ICON` — The header's line icons.

### [`web/src/app/[locale]/movies/page.tsx`](../../../web/src/app/%5Blocale%5D/movies/page.tsx)

Next route for movies page. /movies (owner, 2026-12-17): every movie showing, with the day strip, genres and Filters.

Definitions include `revalidate`, `generateMetadata`, `MoviesPage`.

Uses `web/src/lib/locale.ts`, `web/src/lib/seo.ts`, `web/src/messages/index.ts`, `web/src/components/MoviesBrowser.tsx`, `web/src/lib/api.ts`, `web/src/lib/site.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`.

Referenced by `web/test/city.test.tsx`.

### [`web/src/app/[locale]/not-found.tsx`](../../../web/src/app/%5Blocale%5D/not-found.tsx)

Custom 404 (plan §9.3, P3-04), served with HTTP 404 · also used by /city for unknown slugs.

Definitions include `generateMetadata`, `NotFound`.

Uses `web/src/components/NotFoundView.tsx`, `web/src/lib/locale.ts`, `web/src/messages/index.ts`.

Referenced by `web/src/app/[locale]/missing/page.tsx`, `web/test/foundation.test.tsx`.

### [`web/src/app/[locale]/page.tsx`](../../../web/src/app/%5Blocale%5D/page.tsx)

Home page for the requested language. Builds the initial movie selection.

Definitions include `revalidate`, `generateMetadata`, `Home`.

Uses `web/src/lib/locale.ts`, `web/src/lib/seo.ts`, `web/src/messages/index.ts`, `web/src/messages/format.ts`, `web/src/components/CityView.tsx`, `web/src/lib/site.ts`.

### [`web/src/app/[locale]/privacy/page.tsx`](../../../web/src/app/%5Blocale%5D/privacy/page.tsx)

Next route for privacy page. /privacy (plan §9.3, P3-11).

Definitions include `generateMetadata`, `PrivacyPage`.

Uses `web/src/lib/locale.ts`, `web/src/lib/seo.ts`, `web/src/messages/index.ts`, `web/src/messages/format.ts`, `web/src/components/LocaleLink.tsx`, `web/src/components/PageHeader.tsx`, `web/src/lib/site.ts`.

Referenced by `web/test/info-pages.test.tsx`.

### [`web/src/app/[locale]/search/page.tsx`](../../../web/src/app/%5Blocale%5D/search/page.tsx)

Next route for search page. /search (plan §9.3, P3-09 · design.md §0.6 M15): every match for the nav's search, client-rendered, noindex.

Definitions include `generateMetadata`, `Search`.

Uses `web/src/lib/locale.ts`, `web/src/messages/index.ts`, `web/src/components/SearchPage.tsx`, `web/src/lib/site.ts`.

### [`web/src/app/[locale]/status/page.tsx`](../../../web/src/app/%5Blocale%5D/status/page.tsx)

Next route for status page. /status (plan §9.3, F9, P3-11 · ui.md §4.8): ISR 300 s.

Definitions include `revalidate`, `generateMetadata`, `when`, `StatusPage`.

Uses `web/src/lib/locale.ts`, `web/src/lib/seo.ts`, `web/src/messages/index.ts`, `web/src/messages/format.ts`, `web/src/components/LocaleLink.tsx`, `web/src/lib/api.ts`, `web/src/messages/en.ts`, `web/src/lib/site.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`, `web/src/components/PageHeader.tsx`, `web/src/components/StatusBadge.tsx`.

Referenced by `web/test/info-pages.test.tsx`.

### [`web/src/app/[locale]/terms/page.tsx`](../../../web/src/app/%5Blocale%5D/terms/page.tsx)

Next route for terms page. /terms (design.md §0.6, M25).

Definitions include `generateMetadata`, `TermsPage`.

Uses `web/src/lib/locale.ts`, `web/src/lib/seo.ts`, `web/src/messages/index.ts`, `web/src/messages/format.ts`, `web/src/components/LocaleLink.tsx`, `web/src/components/PageHeader.tsx`, `web/src/lib/site.ts`, `web/src/lib/wadi.ts`.

Referenced by `web/test/info-pages.test.tsx`.

### [`web/src/app/global-error.tsx`](../../../web/src/app/global-error.tsx)

Top-level error document when the normal layout cannot render.

Definitions include `GlobalError`.

Uses `web/src/app/globals.css`, `web/src/lib/locale.ts`, `web/src/components/PageHeader.tsx`, `web/src/lib/site.ts`.

### [`web/src/app/globals.css`](../../../web/src/app/globals.css)

Shared page styling, layout, typography and motion.

Referenced by `web/src/app/[locale]/layout.tsx`, `web/src/app/global-error.tsx`.

### [`web/src/app/robots.ts`](../../../web/src/app/robots.ts)

Next crawler policy and sitemap address.

Definitions include `robots`.

Uses `web/src/lib/seo.ts`.

Referenced by `web/test/seo.test.tsx`.

### [`web/src/app/sitemap.ts`](../../../web/src/app/sitemap.ts)

/sitemap.xml (plan §9.3, P3-10): the home page, every city, the cinema list, every enabled cinema and every movie showing today or tomorrow in any city, with absolute URLs from NEXT_PUBLIC_SITE_URL.

Definitions include `revalidate`, `sitemap`.

Uses `web/src/lib/api.ts`, `web/src/lib/cities.ts`, `web/src/lib/seo.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`.

Referenced by `web/test/seo.test.tsx`.

### [`web/src/components/BackdropPicture.tsx`](../../../web/src/components/BackdropPicture.tsx)

A backdrop img (full width, decorative).

Definitions include `BackdropPicture`.

Uses `web/src/lib/images.ts`.

Referenced by `web/src/components/DetailBackdrop.tsx`, `web/src/components/Hero.tsx`, `web/test/foundation.test.tsx`.

### [`web/src/components/BookingNote.tsx`](../../../web/src/components/BookingNote.tsx)

The reminder above every list of showtimes (ui.md §4.2).

Definitions include `BookingNote`.

Uses `web/src/features/locale/LocaleProvider.tsx`.

Referenced by `web/src/components/CinemaShowtimes.tsx`.

### [`web/src/components/CinemaFlight.tsx`](../../../web/src/components/CinemaFlight.tsx)

A cinema's card as shared elements (design.md §0.6 M18).

Definitions include `CinemaPart`, `cinemaTransitionName`, `CinemaFlight`.

Referenced by `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/components/CinemaShowtimeList.tsx`, `web/src/components/SearchPage.tsx`, `web/src/components/Ticket.tsx`.

### [`web/src/components/CinemaProgramme.tsx`](../../../web/src/components/CinemaProgramme.tsx)

One cinema's movies with their shows, one card per movie (the cinema page · owner, 2026-12-16).

Definitions include `MovieShows`, `CARD_TIMES`, `facts`, `variantsOf`, `CardHead`, `CinemaMovieCard`, `CinemaProgramme`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/en.ts`, `web/src/messages/format.ts`, `web/src/components/LocaleLink.tsx`, `web/src/features/movies/filters.ts`, `web/src/lib/images.ts`, `web/src/lib/types.ts`, `web/src/features/movies/facts.ts`, `web/src/components/Poster.tsx`, `web/src/components/cardMorph.ts`, `web/src/components/cardMotion.ts`, `web/src/components/FlightPoster.tsx`, `web/src/components/ShowtimeGroups.tsx`, `web/src/components/useReveal.ts`.

Referenced by `web/src/components/CinemaShowtimes.tsx`, `web/test/cinema-morph.test.tsx`, `web/test/cinema.test.tsx`.

- `PLACE` — Where these cards sit on the page, for the card the poster flies from and back to.
- `CARD_TIMES` — How many time pills a card shows before "All N showtimes".
- `facts` — "Rated U", "2h 6m", "Comedy": certification, runtime and top genre, when known.
- `variantsOf` — The distinct known formats and languages of the shows, in the order of their first show.
- `CardHead` — The card head: poster, title, format badges, language and the facts line.

### [`web/src/components/CinemaShowtimeList.tsx`](../../../web/src/components/CinemaShowtimeList.tsx)

A movie's showtimes, one row per cinema (design.md §0.6, M11): the cinema's name (a link to its page) with "(times may be old)" when its data is over 6 hours old, its area and, when the user's location is known, its approximate distance · then its times grouped by variant…

Definitions include `CinemaShows`, `CINEMAS_SHOWN`, `CinemaMark`, `CinemaShowtimeList`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/components/LocaleLink.tsx`, `web/src/components/CinemaFlight.tsx`, `web/src/lib/area.ts`, `web/src/lib/chainLogos.ts`, `web/src/lib/types.ts`, `web/src/components/DistanceLabel.tsx`, `web/src/components/SeatLine.tsx`, `web/src/components/ShowtimeGroups.tsx`, `web/src/components/StaleNote.tsx`.

Referenced by `web/src/components/MovieShowtimes.tsx`, `web/test/movie.test.tsx`.

### [`web/src/components/CinemaShowtimes.tsx`](../../../web/src/components/CinemaShowtimes.tsx)

A cinema's showtimes with the date switcher (plan P3-08).

Definitions include `CinemaShowtimesPayload`, `CinemaShowtimes`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/features/locale/navigation.ts`, `web/src/lib/api.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`, `web/src/components/BookingNote.tsx`, `web/src/components/CinemaProgramme.tsx`, `web/src/components/DateTabs.tsx`, `web/src/components/SeatLine.tsx`, `web/src/components/Skeleton.tsx`.

Referenced by `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/test/cinema.test.tsx`.

### [`web/src/components/CinemasDirectory.tsx`](../../../web/src/components/CinemasDirectory.tsx)

/cinemas (design.md §0.6): every cinema, one link row each, for browsing and for "near me" (/near-me redirects here with ?near=1).

Definitions include `CinemasDirectory`, `Directory`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/features/locale/navigation.ts`, `web/src/features/location/PageScope.tsx`, `web/src/features/location/distance.ts`, `web/src/features/location/useLocation.ts`, `web/src/features/time/usePktToday.ts`, `web/src/features/url/useUrlQuery.tsx`, `web/src/lib/api.ts`, `web/src/lib/area.ts`, `web/src/lib/cities.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`, `web/src/components/DateTabs.tsx`, `web/src/components/Ticket.tsx`.

Referenced by `web/src/app/[locale]/cinemas/page.tsx`, `web/test/cinema.test.tsx`.

### [`web/src/components/CityMovies.tsx`](../../../web/src/components/CityMovies.tsx)

Present the city movie list with filter controls and date selection.

Definitions include `TOP_GENRES`, `CityProgramme`, `Programme`, `genreCounts`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/components/LocaleLink.tsx`, `web/src/features/locale/navigation.ts`, `web/src/features/movies/filters.ts`, `web/src/features/time/usePktToday.ts`, `web/src/features/url/useUrlQuery.tsx`, `web/src/lib/api.ts`, `web/src/lib/cities.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`, `web/src/components/DateTabs.tsx`, `web/src/components/FilterSheet.tsx`, `web/src/components/useGlide.ts`, `web/src/components/MovieGrid.tsx`.

Referenced by `web/src/components/MoviesBrowser.tsx`, `web/test/city.test.tsx`.

- `TOP_GENRES` — How many genres sit in the toolbar · the rest are in the filter sheet (design.md M6).
- `genreCounts` — The day's genres with how many movies each, most first (then A–Z).

### [`web/src/components/CityView.tsx`](../../../web/src/components/CityView.tsx)

One city's page (plan §9.3 · design.md M19), or every city's (city null, "All cities"): used by / (all cities) and /city.

Definitions include `SHOWTIMES_REVALIDATE`, `CityView`.

Uses `web/src/features/movies/hero.ts`, `web/src/lib/api.ts`, `web/src/lib/locale.ts`, `web/src/messages/index.ts`, `web/src/lib/cities.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`, `web/src/components/LocationBar.tsx`, `web/src/components/HomeRows.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/components/StaleNote.tsx`, `web/src/lib/site.ts`.

Referenced by `web/src/app/[locale]/[city]/page.tsx`, `web/src/app/[locale]/page.tsx`, `web/test/city.test.tsx`.

### [`web/src/components/DateTabs.tsx`](../../../web/src/components/DateTabs.tsx)

Day tabs (design.md §0.6, M7): Today, Tomorrow, then "Sat 12", each with the day's name over its date.

Definitions include `DAYS_AHEAD`, `STRIP_DAYS`, `validDate`, `dayPhrase`, `DayName`, `DateTabs`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/en.ts`, `web/src/messages/format.ts`, `web/src/lib/time.ts`, `web/src/components/useSheetDialog.ts`.

Referenced by `web/src/components/CinemaShowtimes.tsx`, `web/src/components/CinemasDirectory.tsx`, `web/src/components/CityMovies.tsx`, `web/src/components/MovieShowtimes.tsx`.

- `STRIP_DAYS` — The row's days: Today and Tomorrow. Later dates are in the calendar ("More dates").
- `validDate` — The date URL value if it is today…today+14 (PKT), else today.
- `dayPhrase` — "today", "tomorrow" or "on Sat 12", for sentences about the chosen day.

### [`web/src/components/DetailBackdrop.tsx`](../../../web/src/components/DetailBackdrop.tsx)

The picture behind the movie page's header (figma-redesign-plan.md, PR 4 follow-up): - the TMDB backdrop, when it is sharp enough for a full-width header (the city hero's rule, HERO_BACKDROP_MIN_WIDTH).

Definitions include `DetailBackdrop`.

Uses `web/src/features/movies/hero.ts`, `web/src/lib/images.ts`, `web/src/components/BackdropPicture.tsx`.

Referenced by `web/src/app/[locale]/movies/[slug]/page.tsx`.

### [`web/src/components/DistanceLabel.tsx`](../../../web/src/components/DistanceLabel.tsx)

A cinema's distance (design.md §F.12): "2.4 km · approx.

Definitions include `DistanceLabel`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/features/location/distance.ts`.

Referenced by `web/src/components/CinemaShowtimeList.tsx`, `web/src/components/Ticket.tsx`.

### [`web/src/components/EnterPace.tsx`](../../../web/src/components/EnterPace.tsx)

The entrances' pace (globals.css, "Entrances").

Definitions include `EnterPace`.

Referenced by `web/src/app/[locale]/layout.tsx`.

### [`web/src/components/FilterSheet.tsx`](../../../web/src/components/FilterSheet.tsx)

The filter sheet (design.md §0.6, M6): every genre, then Language, Format and Sort, as native radio groups in a modal dialog (a bottom sheet on a phone, a centred panel from 640px).

Definitions include `SheetGroup`, `FilterSheetHandle`, `FilterSheet`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/components/useSheetDialog.ts`.

Referenced by `web/src/components/CityMovies.tsx`.

### [`web/src/components/FlightPoster.tsx`](../../../web/src/components/FlightPoster.tsx)

A card's poster frame, named movie-poster-{slug} (shared with the movie page's poster, so the move between them flies · globals.css) only on the card last clicked for that movie: a movie can have several cards on a page, and the poster leaves from and comes back to the one…

Definitions include `FlightPoster`.

Uses `web/src/components/cardMotion.ts`, `web/src/features/movies/facts.ts`.

Referenced by `web/src/components/CinemaProgramme.tsx`, `web/src/components/MovieCard.tsx`, `web/src/components/SearchPage.tsx`.

### [`web/src/components/Hero.tsx`](../../../web/src/components/Hero.tsx)

The home and city pages' hero (design.md §0.6, M22 and M31 · owner, 2026-12-26): one whole rounded picture card under the site's bar.

Definitions include `HERO_SIZES`, `HeroImage`, `useNow`, `upcoming`, `Hero`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/components/LocaleLink.tsx`, `web/src/features/movies/filters.ts`, `web/src/features/movies/hero.ts`, `web/src/lib/cities.ts`, `web/src/lib/images.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`, `web/src/components/BackdropPicture.tsx`, `web/src/components/HeroProjector.tsx`, `web/src/features/movies/facts.ts`, `web/src/components/navMotion.ts`.

Referenced by `web/src/components/HomeRows.tsx`, `web/test/city.test.tsx`.

- `HERO_SIZES` — How wide the card is drawn: the screen less its gutters (--page-x 16 / 24 / 32px).
- `PHONE_SIZES` — How wide the card is on a phone, for the poster's source.
- `POSTER_SIZES` — How wide the sharp poster of a movie without a backdrop is drawn (shown from 1024px).
- `PRELOAD_MS` — The next movie's picture is asked for this long after a movie comes on.
- `SWAP_MS` — The text fades out this long before the next movie's fades in (globals.css, .hero-swap).
- `HeroImage` — The backdrop, or the poster fallback.
- `useNow` — The clock for "Next show": the server's at first, the visitor's after, every 30 seconds.
- `upcoming` — What the "Next show" card can say: a show, only its time, or neither.

### [`web/src/components/HeroProjector.tsx`](../../../web/src/components/HeroProjector.tsx)

Start and stop the hero graphics effect and handle the fallback still.

Definitions include `HeroProjector`.

Uses `web/src/components/projector/stage.ts`.

Referenced by `web/src/components/Hero.tsx`.

### [`web/src/components/HistoryTransition.tsx`](../../../web/src/components/HistoryTransition.tsx)

Back and Forward with the poster morph (globals.css, "shared-element poster morph").

Definitions include `noteMove`, `holdTop`, `holdForMorph`, `HistoryHold`, `HistoryScroll`.

Uses `web/src/components/cardMotion.ts`.

Referenced by `web/src/app/[locale]/layout.tsx`.

- `positions` — Scroll positions by page (path and query).
- `pageKey` — Page key as HistoryScroll builds it (path, and the query as URLSearchParams prints it).
- `HistoryHold` — Holds Back and Forward from a movie page for the morph, and notes scroll positions.
- `HistoryScroll` — After Back or Forward, puts the page back where it was. Reads the query: needs Suspense.

### [`web/src/components/HomeRows.tsx`](../../../web/src/components/HomeRows.tsx)

Compose themed movie rows from city scope and movie data.

Definitions include `HomeRows`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/components/LocaleLink.tsx`, `web/src/features/movies/hero.ts`, `web/src/features/movies/rows.ts`, `web/src/features/time/usePktToday.ts`, `web/src/lib/api.ts`, `web/src/lib/cities.ts`, `web/src/lib/area.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`, `web/src/components/Hero.tsx`, `web/src/components/SeeAll.tsx`, `web/src/components/Tagline.tsx`, `web/src/components/MovieCard.tsx`, `web/src/components/MovieRow.tsx`, `web/src/components/Ticket.tsx`, `web/src/components/useReveal.ts`.

Referenced by `web/src/components/CityView.tsx`.

### [`web/src/components/InView.tsx`](../../../web/src/components/InView.tsx)

A block whose entrance plays when it scrolls into view (globals.css, data-in): "wait" holds it, "go" plays it.

Definitions include `InView`.

Referenced by `web/src/components/SiteFooter.tsx`, `web/src/components/Tagline.tsx`.

### [`web/src/components/Intro.tsx`](../../../web/src/components/Intro.tsx)

The opening animation (owner, 2026-12-17): the site's name lights up letter by letter inside a frame of chasing marquee bulbs, a film-reel ring turns under it, a gold shine runs through the name, then an iris opens from the centre onto the page.

Definitions include `INTRO_KEY`, `INTRO_MS`, `Intro`.

Uses `web/src/lib/site.ts`.

Referenced by `web/src/app/[locale]/layout.tsx`.

### [`web/src/components/JsonLdScript.tsx`](../../../web/src/components/JsonLdScript.tsx)

One JSON-LD block (plan §9.3).

Definitions include `JsonLdScript`.

Uses `web/src/lib/seo.ts`.

Referenced by `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/app/[locale]/movies/[slug]/page.tsx`.

### [`web/src/components/LanguageScript.tsx`](../../../web/src/components/LanguageScript.tsx)

What the language switch does besides being a link (LanguageSwitch.tsx · design.md §0.6, M29).

Definitions include `LanguageScript`.

Uses `web/src/lib/locale.ts`.

Referenced by `web/src/app/[locale]/layout.tsx`.

### [`web/src/components/LanguageSwitch.tsx`](../../../web/src/components/LanguageSwitch.tsx)

The language switch (design.md §0.6, M29 · rulebook GR-LN-2): EN  اردو in the nav from 1000px, one button with the other language's name below that, and a line in the footer.

Definitions include `useOther`, `Name`, `LanguageSwitch`, `LanguageLink`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/features/locale/navigation.ts`, `web/src/features/url/useUrlQuery.tsx`, `web/src/lib/locale.ts`.

Referenced by `web/src/components/SiteFooter.tsx`, `web/src/components/SiteNav.tsx`.

### [`web/src/components/LiveOnLoad.tsx`](../../../web/src/components/LiveOnLoad.tsx)

A page takes taps from its first paint.

Definitions include `LiveOnLoad`.

Referenced by `web/src/app/[locale]/layout.tsx`.

### [`web/src/components/LocaleLink.tsx`](../../../web/src/components/LocaleLink.tsx)

Every link inside the site: Next's Link, given a plain address (/movies), going to that page in the language of the page it is on.

Definitions include `Link`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/lib/locale.ts`.

Referenced by `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/e2e/tokens/page.tsx`, `web/src/app/[locale]/error.tsx`, `web/src/app/[locale]/privacy/page.tsx`, `web/src/app/[locale]/status/page.tsx`, `web/src/app/[locale]/terms/page.tsx`, `web/src/components/CinemaProgramme.tsx`, `web/src/components/CinemaShowtimeList.tsx`, `web/src/components/CityMovies.tsx`, `web/src/components/Hero.tsx`, `web/src/components/HomeRows.tsx`, `web/src/components/MovieCard.tsx`, `web/src/components/MovieGone.tsx`, `web/src/components/MovieHeroActions.tsx`, `web/src/components/NotFoundView.tsx`, `web/src/components/SearchPage.tsx`, `web/src/components/SeeAll.tsx`, `web/src/components/SiteFooter.tsx`, `web/src/components/SiteNav.tsx`, `web/src/components/Ticket.tsx`, `web/src/components/TomorrowLink.tsx`, `web/test/locale.test.tsx`.

### [`web/src/components/LocationBar.tsx`](../../../web/src/components/LocationBar.tsx)

The heading under the featured movie (design.md §0.6): the page's h1, then one line with how many cinemas show something on the page's day and, on "All cities", in how many cities, and the newest update among them: "24 cinemas in 9 cities · Updated 7:08 PM PKT".

Definitions include `LocationBar`.

Uses `web/src/messages/en.ts`, `web/src/messages/format.ts`, `web/src/lib/time.ts`.

Referenced by `web/src/components/CityView.tsx`, `web/test/city.test.tsx`.

### [`web/src/components/MoreMovies.tsx`](../../../web/src/components/MoreMovies.tsx)

The movie page's "More movies" row (design.md M13 · owner, 2026-12-17, replacing the one link "All movies in {scope} →"): the scope's other movies on the day shown, as the grid's poster cards in one row that scrolls sideways and snaps to each card.

Definitions include `MoreMovies`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/lib/api.ts`, `web/src/lib/cities.ts`, `web/src/lib/types.ts`, `web/src/components/MovieCard.tsx`.

Referenced by `web/src/components/MovieShowtimes.tsx`.

### [`web/src/components/MovieCard.tsx`](../../../web/src/components/MovieCard.tsx)

One movie in the grid (design.md §0.6, M8).

Definitions include `isNew`, `MovieCard`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/components/LocaleLink.tsx`, `web/src/features/movies/facts.ts`, `web/src/features/movies/filters.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`, `web/src/components/cardMotion.ts`, `web/src/components/FlightPoster.tsx`, `web/src/components/Poster.tsx`.

Referenced by `web/src/components/HomeRows.tsx`, `web/src/components/MoreMovies.tsx`, `web/src/components/MovieGrid.tsx`.

- `isNew` — Released within the 7 days up to day (PKT dates · unknown dates are never new).

### [`web/src/components/MovieGone.tsx`](../../../web/src/components/MovieGone.tsx)

The missing movie's page.

Definitions include `MovieGone`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/lib/locale.ts`, `web/src/lib/site.ts`, `web/src/messages/pages.en.ts`, `web/src/components/LocaleLink.tsx`.

Referenced by `web/src/app/[locale]/movies/[slug]/not-found.tsx`.

### [`web/src/components/MovieGrid.tsx`](../../../web/src/components/MovieGrid.tsx)

The poster grid (ui.md §3.5): 2 columns on a phone, 3 at 768, 4 at 1024, 5 at 1280 and 6 at 1440.

Definitions include `FIRST_PAGE`, `MORE_PAGE`, `MovieGrid`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/lib/cities.ts`, `web/src/lib/types.ts`, `web/src/components/MovieCard.tsx`, `web/src/components/useReveal.ts`.

Referenced by `web/src/components/CityMovies.tsx`.

### [`web/src/components/MovieHeroActions.tsx`](../../../web/src/components/MovieHeroActions.tsx)

The movie page header's two script-backed controls (design.md §0.6 M20).

Definitions include `BackLink`, `ShareButton`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/components/LocaleLink.tsx`, `web/src/features/locale/navigation.ts`.

Referenced by `web/src/app/[locale]/movies/[slug]/page.tsx`.

### [`web/src/components/MovieRow.tsx`](../../../web/src/components/MovieRow.tsx)

One themed row on the home and city pages (design.md M19 · owner, 2026-12-17): a heading and poster cards in one line that scrolls sideways, snapping to each card.

Definitions include `MovieRow`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/components/useReveal.ts`.

Referenced by `web/src/components/HomeRows.tsx`, `web/test/movie-row.test.tsx`.

### [`web/src/components/MovieShowtimes.tsx`](../../../web/src/components/MovieShowtimes.tsx)

A movie's showtimes for one city and date (plan P3-07, §9.3 · design.md §0.6, M11 and M13).

Definitions include `byCity`, `byEarliestShow`, `newestScrape`, `MovieShowtimesPayload`, `MovieShowtimesInitial`, `MovieShowtimes`, `MovieShowtimesStatic`, `ShowtimesView`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/features/locale/navigation.ts`, `web/src/features/location/distance.ts`, `web/src/features/location/PageScope.tsx`, `web/src/features/location/useLocation.ts`, `web/src/lib/api.ts`, `web/src/lib/cities.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`, `web/src/components/CinemaShowtimeList.tsx`, `web/src/components/DateTabs.tsx`, `web/src/components/MoreMovies.tsx`, `web/src/components/Skeleton.tsx`.

Referenced by `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/components/CityView.tsx`, `web/test/movie.test.tsx`.

- `byCity` — The groups split by city, in the bundled city order (Lahore, Karachi, ...).
- `byEarliestShow` — Cinemas whose first show is earliest come first (ties: A to Z).
- `newestScrape` — The newest successful scrape among these cinemas, or undefined.
- `FRESH_MS` — Fresh for the API's 5-minute edge cache, so the server-rendered day is not refetched on mount.
- `MovieShowtimes` — The showtimes for the URL's city, date and filters (needs a Suspense boundary).
- `MovieShowtimesStatic` — The same view with no URL query: the server-rendered "All cities" fallback.

### [`web/src/components/MoviesBrowser.tsx`](../../../web/src/components/MoviesBrowser.tsx)

Browse the server movie list and fetch day-specific results in the browser.

Definitions include `MoviesBrowser`, `Browser`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/features/locale/navigation.ts`, `web/src/features/location/PageScope.tsx`, `web/src/features/location/useLocation.ts`, `web/src/features/url/useUrlQuery.tsx`, `web/src/lib/api.ts`, `web/src/lib/cities.ts`, `web/src/lib/types.ts`, `web/src/components/CityMovies.tsx`, `web/src/components/PageHeader.tsx`.

Referenced by `web/src/app/[locale]/movies/page.tsx`, `web/test/city.test.tsx`.

### [`web/src/components/NotFoundView.tsx`](../../../web/src/components/NotFoundView.tsx)

The 404 page's content, in the page's language: a not-found file gets no params.

Definitions include `NotFoundView`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/lib/site.ts`, `web/src/components/LocaleLink.tsx`, `web/src/components/PageHeader.tsx`.

Referenced by `web/src/app/[locale]/not-found.tsx`.

### [`web/src/components/PageHeader.tsx`](../../../web/src/components/PageHeader.tsx)

The inner pages' heading (figma-redesign-plan.md, PR 6, "page shell"): a small label, a large title and one line of text.

Definitions include `PageHeader`.

Referenced by `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/cinemas/page.tsx`, `web/src/app/[locale]/error.tsx`, `web/src/app/[locale]/privacy/page.tsx`, `web/src/app/[locale]/status/page.tsx`, `web/src/app/[locale]/terms/page.tsx`, `web/src/app/global-error.tsx`, `web/src/components/MoviesBrowser.tsx`, `web/src/components/NotFoundView.tsx`.

### [`web/src/components/Poster.tsx`](../../../web/src/components/Poster.tsx)

A poster (plan §11.3.4): a plain img with srcset, never next/image.

Definitions include `PosterProps`, `Poster`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/lib/images.ts`.

Referenced by `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/components/CinemaProgramme.tsx`, `web/src/components/MovieCard.tsx`, `web/src/components/SearchPage.tsx`, `web/test/foundation.test.tsx`.

### [`web/src/components/Providers.tsx`](../../../web/src/components/Providers.tsx)

TanStack Query for client-side data (plan §9.3: showtimes per city and date, filters applied in the browser).

Definitions include `Providers`.

Referenced by `web/src/app/[locale]/layout.tsx`.

### [`web/src/components/SearchPage.tsx`](../../../web/src/components/SearchPage.tsx)

The search results page (/search?q=, design.md §0.6 M15).

Definitions include `SEARCH_POSTERS`, `SearchPage`, `SearchStart`, `Highlight`, `Results`.

Uses `web/src/messages/format.ts`, `web/src/features/movies/filters.ts`, `web/src/components/LocaleLink.tsx`, `web/src/features/locale/LocaleProvider.tsx`, `web/src/features/locale/navigation.ts`, `web/src/features/location/PageScope.tsx`, `web/src/features/location/useLocation.ts`, `web/src/features/search/match.ts`, `web/src/features/movies/useSearchableMovies.ts`, `web/src/lib/api.ts`, `web/src/lib/area.ts`, `web/src/lib/cities.ts`, `web/src/lib/locale.ts`, `web/src/lib/types.ts`, `web/src/components/CinemaFlight.tsx`, `web/src/components/FlightPoster.tsx`, `web/src/components/Poster.tsx`, `web/src/components/cardMotion.ts`.

Referenced by `web/src/app/[locale]/search/page.tsx`, `web/test/search.test.tsx`.

### [`web/src/components/SeatLine.tsx`](../../../web/src/components/SeatLine.tsx)

One seat line per cinema (or per cinema page), instead of a badge on every chip (ui.md §4.2): - a cinema without seat data, or whose shows are all unknown: "Seat status not available" · - otherwise the legend for the chips' dot ("Seats available", only when a show has seats)…

Definitions include `SeatLine`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/lib/site.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`.

Referenced by `web/src/app/[locale]/e2e/tokens/page.tsx`, `web/src/components/CinemaShowtimeList.tsx`, `web/src/components/CinemaShowtimes.tsx`, `web/test/movie.test.tsx`.

### [`web/src/components/SeeAll.tsx`](../../../web/src/components/SeeAll.tsx)

The olive-bordered button at the end of a row's heading (owner, 2026-12-23): "All horror movies →".

Definitions include `SeeAll`.

Uses `web/src/components/LocaleLink.tsx`.

Referenced by `web/src/components/HomeRows.tsx`.

### [`web/src/components/ShowtimeChip.tsx`](../../../web/src/components/ShowtimeChip.tsx)

One show (design.md §0.6, M12): the PKT time, large and tabular, on the raised fill.

Definitions include `variantParts`, `ShowtimeChip`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/en.ts`, `web/src/messages/format.ts`, `web/src/lib/site.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`.

Referenced by `web/src/app/[locale]/e2e/tokens/page.tsx`, `web/src/components/ShowtimeGroups.tsx`, `web/test/movie.test.tsx`.

- `variantParts` — The show's format and language, when known: "3D", "Urdu".

### [`web/src/components/ShowtimeGroups.tsx`](../../../web/src/components/ShowtimeGroups.tsx)

One cinema's times for one movie, grouped by variant (design.md §0.6, M11): format and language, "2D · Urdu".

Definitions include `VariantGroup`, `byVariant`, `VariantBadges`, `ShowtimeGroups`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/en.ts`, `web/src/lib/types.ts`, `web/src/components/ShowtimeChip.tsx`.

Referenced by `web/src/components/CinemaProgramme.tsx`, `web/src/components/CinemaShowtimeList.tsx`, `web/test/movie.test.tsx`.

### [`web/src/components/SiteFooter.tsx`](../../../web/src/components/SiteFooter.tsx)

Site footer (design.md §0.6, M22 · owner, 2026-12-23): the page's colours inverted, sandstone on olive, laid out like the other Wadi sites' footers.

Definitions include `TMDB_NOTICE`, `Column`, `SiteFooter`.

Uses `web/src/components/LocaleLink.tsx`, `web/src/lib/locale.ts`, `web/src/messages/index.ts`, `web/src/messages/format.ts`, `web/src/lib/cities.ts`, `web/src/lib/site.ts`, `web/src/components/InView.tsx`, `web/src/components/LanguageSwitch.tsx`, `web/src/components/TmdbLogo.tsx`, `web/src/components/TomorrowLink.tsx`, `web/src/components/wadi/WadiFooterStrip.tsx`.

Referenced by `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/layout.tsx`, `web/test/foundation.test.tsx`.

### [`web/src/components/SiteHeader.tsx`](../../../web/src/components/SiteHeader.tsx)

Site header (figma-redesign-plan.md, PR 2): {@link SiteNav}, server-rendered, so its links and the search form (a plain GET to /search) work without JavaScript.

Definitions include `SiteHeader`.

Uses `web/src/components/SiteNav.tsx`.

Referenced by `web/src/app/[locale]/layout.tsx`.

### [`web/src/components/SiteNav.tsx`](../../../web/src/components/SiteNav.tsx)

The site nav (design.md §0.6, M31 · owner, 2026-12-26).

Definitions include `API_SEARCH_DELAY_MS`, `Icon`, `SiteNav`, `menuItems`.

Uses `web/src/messages/format.ts`, `web/src/components/LanguageSwitch.tsx`, `web/src/components/LocaleLink.tsx`, `web/src/features/locale/navigation.ts`, `web/src/features/location/PageScope.tsx`, `web/src/features/location/useLocation.ts`, `web/src/features/search/match.ts`, `web/src/features/movies/useSearchableMovies.ts`, `web/src/features/movies/filters.ts`, `web/src/lib/locale.ts`, `web/src/features/locale/LocaleProvider.tsx`, `web/src/lib/images.ts`, `web/src/lib/api.ts`, `web/src/lib/cities.ts`, `web/src/lib/site.ts`, `web/src/lib/types.ts`, `web/src/components/navMotion.ts`.

Referenced by `web/src/components/SiteHeader.tsx`, `web/test/nav.test.tsx`.

- `API_SEARCH_DELAY_MS` — Pause in typing before the nav asks the search API (only when nothing local matches).
- `WIDE` — The width from which the bar holds everything (globals.css, "Site nav").
- `NARROW` — Below it the language and the city are in the menu.
- `FLOAT_AFTER` — How far the page scrolls before the bar pops free, and back: two limits, so it never flickers.
- `narrow` — The server and the first render draw the wide bar · its CSS hides what a phone moves away.
- `typeAhead` — Keys typed after / before the search box has focus, handed to it.
- `onSearchLink` — The Search link opens the field in place (on /search too, with the page's query).
- `end` — The language and the city: in the bar, or under 900px in the menu. Never in both.

### [`web/src/components/Skeleton.tsx`](../../../web/src/components/Skeleton.tsx)

Loading placeholders for the parts that load in the browser (ui.md §5.1): olive blocks in the shape of what is coming, so nothing jumps when it arrives.

Definitions include `ShowtimesSkeleton`, `ListSkeleton`.

Uses `web/src/features/locale/LocaleProvider.tsx`.

Referenced by `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/components/CinemaShowtimes.tsx`, `web/src/components/MovieShowtimes.tsx`.

### [`web/src/components/StaleNote.tsx`](../../../web/src/components/StaleNote.tsx)

"Last updated …" for a cinema whose showtimes have not been refreshed for 6 hours (ui.md §5.5).

Definitions include `useStaleSince`, `StaleNote`, `StaleFlag`, `DataAgeBar`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/lib/booking.ts`, `web/src/lib/time.ts`.

Referenced by `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/components/CinemaShowtimeList.tsx`, `web/src/components/CityView.tsx`, `web/test/city.test.tsx`, `web/test/movie.test.tsx`.

### [`web/src/components/StatusBadge.tsx`](../../../web/src/components/StatusBadge.tsx)

A cinema's health on /status (plan F9): text first, colour as a second cue.

Definitions include `StatusBadge`.

Uses `web/src/lib/types.ts`.

Referenced by `web/src/app/[locale]/status/page.tsx`.

### [`web/src/components/Tagline.tsx`](../../../web/src/components/Tagline.tsx)

The home and city pages' two animated headlines (design.md §0.6, M22 · owner, 2026-12-23): each word rises out of its own mask, then a brush line draws itself under the last words.

Definitions include `Word`, `Words`, `Tagline`, `CinemaTagline`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/components/InView.tsx`.

Referenced by `web/src/components/HomeRows.tsx`.

### [`web/src/components/Ticket.tsx`](../../../web/src/components/Ticket.tsx)

One cinema as a ticket, on /cinemas and in the home page's Cinemas row.

Definitions include `Ticket`.

Uses `web/src/features/locale/LocaleProvider.tsx`, `web/src/messages/format.ts`, `web/src/components/LocaleLink.tsx`, `web/src/lib/chainLogos.ts`, `web/src/components/CinemaFlight.tsx`, `web/src/components/DistanceLabel.tsx`.

Referenced by `web/src/components/CinemasDirectory.tsx`, `web/src/components/HomeRows.tsx`.

### [`web/src/components/TmdbLogo.tsx`](../../../web/src/components/TmdbLogo.tsx)

The official TMDB logo (plan §11.3.5 attribution), inlined from web/public/tmdb-logo.svg (downloaded by the owner from themoviedb.org/about/logos-attribution, 2026-11-30): no image request, so pages that must load no images (error pages, /about, /privacy, /status) can still…

Definitions include `TmdbLogo`.

Referenced by `web/src/app/[locale]/about/page.tsx`, `web/src/components/SiteFooter.tsx`.

### [`web/src/components/TomorrowLink.tsx`](../../../web/src/components/TomorrowLink.tsx)

A link to tomorrow's movies.

Definitions include `TomorrowLink`.

Uses `web/src/components/LocaleLink.tsx`, `web/src/lib/time.ts`.

Referenced by `web/src/components/SiteFooter.tsx`.

### [`web/src/components/cardMorph.ts`](../../../web/src/components/cardMorph.ts)

The cinema card's container transform (owner, 2026-12-16): "All N showtimes" lifts the card out of the grid and carries it to the dialog in the centre · closing carries it back.

Definitions include `MORPH_MS`, `MORPH_EASE`, `Box`, `MorphFrames`, `morphFrames`, `reducedMotion`, `canMorph`, `playMorph`, `stopMorph`.

Referenced by `web/src/components/CinemaProgramme.tsx`, `web/test/cinema.test.tsx`.

- `CARD_RADIUS` — The card's corner radius (globals.css, .cine-card).
- `canMorph` — Whether the morph can run: Element.animate exists and motion is not reduced.

### [`web/src/components/cardMotion.ts`](../../../web/src/components/cardMotion.ts)

The cards around a poster as it opens or comes back (design.md §0.6 M18 · the owner's design preview).

Definitions include `subscribeFlies`, `noteCard`, `flies`, `returnCard`, `center`, `stepFrom`, `nameCards`, `unname`, `armRecede`, `armReturn`, `animate`, `hook`.

Referenced by `web/src/components/CinemaProgramme.tsx`, `web/src/components/FlightPoster.tsx`, `web/src/components/HistoryTransition.tsx`, `web/src/components/MovieCard.tsx`, `web/src/components/SearchPage.tsx`.

- `STEP` — How far a card steps away, and the most its start waits (the farthest cards).
- `clicked` — Per movie, the place of its card last clicked, and where on screen that card sat.
- `subscribeFlies` — For useSyncExternalStore: a click moved some movie's flight to another card.
- `noteCard` — Notes the card clicked (any plain click, reduced motion too: Back's focus uses it).
- `flies` — Whether this card is the one its poster flies from and back to (the last one clicked).
- `stepFrom` — Away from origin: a {@link STEP} px move and a start that waits with the distance.
- `settle` — The card is back on screen around a flying poster: it skips its own entrance (globals.css).
- `unname` — Takes the names off, unless a later transition has named the card since.
- `owners` — Which transition named each card.
- `armRecede` — A card was clicked (a plain click): its neighbours step away on the move that follows.
- `armReturn` — Back from this movie's page is about to show the cards again.
- `hook` — Wraps document.startViewTransition once, so the moves above join React's transition.

### [`web/src/components/navMotion.ts`](../../../web/src/components/navMotion.ts)

The moving parts of the site nav (design.md §0.6, M31 · SiteNav.tsx · globals.css "Site nav"): the projector beam behind the tabs, and the bar opening up for Search.

Definitions include `tintBeam`, `Beam`, `createBeam`, `Opening`, `createOpening`.

Referenced by `web/src/components/Hero.tsx`, `web/src/components/SiteNav.tsx`.

- `LIGHT` — The light of the movie on show, by its first genre · any other page has the warm lamp.
- `tintBeam` — Cross-fades the beam to a genre's light. Null: the warm lamp.
- `FRAME` — Milliseconds between two worked-out positions.
- `SHUT` — A softer start: the list and the text go first.
- `barParts` — The bar: round ends that slide, and a middle that stretches between them.
- `fieldParts` — The field: its right end cuts off whatever its left end has not reached yet.

### [`web/src/components/projector/config.ts`](../../../web/src/components/projector/config.ts)

Every tuning value for the hero's 3D projector (design.md §0.6, M22).

Definitions include `PROJECTOR`.

Referenced by `web/src/components/projector/stage.ts`.

### [`web/src/components/projector/light.js`](../../../web/src/components/projector/light.js)

Card in the plane of the screen: y runs along the beam, 0 at the glass, 1 at its end.

Definitions include `makeBeam`, `makeDust`, `makeHalo`, `makeShadow`.

Referenced by `web/src/components/projector/renderer.js`.

- `makeBeam` — Card in the plane of the screen: y runs along the beam, 0 at the glass, 1 at its end.
- `makeDust` — Specks drifting up inside the beam only · their paths are worked out on the GPU.

### [`web/src/components/projector/model.js`](../../../web/src/components/projector/model.js)

Collects geometry per material and merges it, so each material is one draw call.

Definitions include `materials`, `Parts`, `roundedPlate`, `flange`, `reel`, `sprocket`, `filmTexture`, `ribbon`, `lens`, `buildProjector`.

Referenced by `web/src/components/projector/renderer.js`.

- `Parts` — Collects geometry per material and merges it, so each material is one draw call.
- `flange` — One side of a reel: a rim, five open windows and the spokes between them.
- `filmTexture` — A strip with sprocket holes and frames, drawn once on a small canvas.
- `ribbon` — The film: a flat ribbon following a curve, its width along Z.
- `lens` — Lens assembly. Its optical axis is local +Y · tip is where the light leaves the glass.
- `buildProjector` — tilt: how far the head leans back, in radians.

### [`web/src/components/projector/renderer.js`](../../../web/src/components/projector/renderer.js)

Mount and draw the Three.js projector scene, manage frame rate and release resources.

Definitions include `mount`.

Uses `web/src/components/projector/model.js`, `web/src/components/projector/light.js`.

Referenced by `web/src/components/projector/worker.js`.

- `axis` — Where the glass is and which way it points, in screen units (y up), read from the model.

### [`web/src/components/projector/stage.ts`](../../../web/src/components/projector/stage.ts)

Runs the hero's projector (design.md §0.6, M22).

Definitions include `STILL_SRC`, `weak`, `mountMachine`, `Stage`, `startStage`.

Uses `web/src/components/projector/config.ts`, `web/src/components/projector/worker.js`.

Referenced by `web/src/components/HeroProjector.tsx`.

- `weak` — Devices that get the still picture: data saver, little memory or few cores.
- `mountMachine` — The page's side of the worker. Throws where a canvas cannot be handed to a worker.
- `castLight` — The faint light over the hero (plain CSS, .throw). lens: the glass inside the box.
- `sync` — The drawing loop runs only while the projector can be seen.

### [`web/src/components/projector/worker.js`](../../../web/src/components/projector/worker.js)

Render on a separate browser thread and reply to stage messages.

Uses `web/src/components/projector/renderer.js`.

Referenced by `web/src/components/projector/stage.ts`.

### [`web/src/components/useGlide.ts`](../../../web/src/components/useGlide.ts)

The sliding fill of a pill group (owner, 2026-12-17): instead of each chosen pill drawing its own fill, one shape (.glider, the group's first child) sits behind the pills and slides to the chosen one, taking its size and corners in the genre row.

Definitions include `useGlide`.

Referenced by `web/src/components/CityMovies.tsx`, `web/test/glide.test.tsx`.

### [`web/src/components/useReveal.ts`](../../../web/src/components/useReveal.ts)

Entrances for the part of a list below the screen (globals.css, "Entrances").

Definitions include `useReveal`.

Referenced by `web/src/components/CinemaProgramme.tsx`, `web/src/components/HomeRows.tsx`, `web/src/components/MovieGrid.tsx`, `web/src/components/MovieRow.tsx`.

### [`web/src/components/useSheetDialog.ts`](../../../web/src/components/useSheetDialog.ts)

Coordinate dialog opening, focus and animated closing.

Definitions include `useSheetDialog`.

Referenced by `web/src/components/DateTabs.tsx`, `web/src/components/FilterSheet.tsx`.

### [`web/src/components/wadi/WadiFooterMark.tsx`](../../../web/src/components/wadi/WadiFooterMark.tsx)

Wadi footer art (GR-UI-7): the arm's name in Climate Crisis rising from behind the shared ridge.

Definitions include `WadiFooterMark`.

Uses `web/src/components/wadi/mark.generated.ts`.

Referenced by `web/src/components/wadi/WadiFooterStrip.tsx`.

### [`web/src/components/wadi/WadiFooterStrip.tsx`](../../../web/src/components/wadi/WadiFooterStrip.tsx)

The shared Wadi footer strip (GR-UI-7): the arm's wordmark behind the shared ridge, with the credits line on the ridge ground (below the art on phones).

Definitions include `WadiFooterStrip`.

Uses `web/src/components/wadi/WadiFooterMark.tsx`.

Referenced by `web/src/components/SiteFooter.tsx`.

### [`web/src/components/wadi/mark.generated.ts`](../../../web/src/components/wadi/mark.generated.ts)

Generated path data consumed by the Wadi footer.

Definitions include `MARK_NAME`, `MARK_SRC`, `MARK_WIDTH`, `MARK_HEIGHT`.

Referenced by `web/e2e/foundation.spec.ts`, `web/src/components/wadi/WadiFooterMark.tsx`.

### [`web/src/features/locale/LocaleProvider.tsx`](../../../web/src/features/locale/LocaleProvider.tsx)

The page's language and lines for client components: the root layout sets both from the address, so a page carries its own language's lines and never the other's.

Definitions include `LocaleProvider`, `useLocale`, `useMessages`.

Uses `web/src/lib/locale.ts`, `web/src/messages/en.ts`, `web/src/messages/fallback.ts`.

Referenced by `web/src/app/[locale]/error.tsx`, `web/src/app/[locale]/layout.tsx`, `web/src/components/BookingNote.tsx`, `web/src/components/CinemaProgramme.tsx`, `web/src/components/CinemaShowtimeList.tsx`, `web/src/components/CinemaShowtimes.tsx`, `web/src/components/CinemasDirectory.tsx`, `web/src/components/CityMovies.tsx`, `web/src/components/DateTabs.tsx`, `web/src/components/DistanceLabel.tsx`, `web/src/components/FilterSheet.tsx`, `web/src/components/Hero.tsx`, `web/src/components/HomeRows.tsx`, `web/src/components/LanguageSwitch.tsx`, `web/src/components/LocaleLink.tsx`, `web/src/components/MoreMovies.tsx`, `web/src/components/MovieCard.tsx`, `web/src/components/MovieGone.tsx`, `web/src/components/MovieGrid.tsx`, `web/src/components/MovieHeroActions.tsx`, `web/src/components/MovieRow.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/components/MoviesBrowser.tsx`, `web/src/components/NotFoundView.tsx`, `web/src/components/Poster.tsx`, `web/src/components/SearchPage.tsx`, `web/src/components/SeatLine.tsx`, `web/src/components/ShowtimeChip.tsx`, `web/src/components/ShowtimeGroups.tsx`, `web/src/components/SiteNav.tsx`, `web/src/components/Skeleton.tsx`, `web/src/components/StaleNote.tsx`, `web/src/components/Tagline.tsx`, `web/src/components/Ticket.tsx`, `web/src/features/locale/navigation.ts`, `web/test/locale.test.tsx`.

### [`web/src/features/locale/navigation.ts`](../../../web/src/features/locale/navigation.ts)

Next's navigation hooks for a site in two languages.

Definitions include `usePathname`, `useRouter`.

Uses `web/src/lib/locale.ts`, `web/src/features/locale/LocaleProvider.tsx`.

Referenced by `web/src/components/CinemaShowtimes.tsx`, `web/src/components/CinemasDirectory.tsx`, `web/src/components/CityMovies.tsx`, `web/src/components/LanguageSwitch.tsx`, `web/src/components/MovieHeroActions.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/components/MoviesBrowser.tsx`, `web/src/components/SearchPage.tsx`, `web/src/components/SiteNav.tsx`, `web/test/locale.test.tsx`.

### [`web/src/features/location/LocationProvider.tsx`](../../../web/src/features/location/LocationProvider.tsx)

Location state for the whole site (plan §9.3 "Location flow"): 1.

Definitions include `LocationStatus`, `LocationValue`, `LocationContext`, `GEO_OPTIONS`, `LocationProvider`.

Uses `web/src/lib/types.ts`, `web/src/features/location/distance.ts`, `web/src/features/location/storage.ts`.

Referenced by `web/src/app/[locale]/layout.tsx`, `web/src/features/location/useLocation.ts`, `web/test/cinema.test.tsx`, `web/test/city.test.tsx`, `web/test/location.test.tsx`, `web/test/movie.test.tsx`, `web/test/nav.test.tsx`, `web/test/search.test.tsx`, `web/test/seo.test.tsx`.

### [`web/src/features/location/PageScope.tsx`](../../../web/src/features/location/PageScope.tsx)

The page's location scope (design.md §G.2).

Definitions include `PageScope`, `PageScopeProvider`, `usePageScopeContext`, `useRegisterPageScope`, `usePageScope`, `useOpenCityMenu`, `useCityMenuOpener`.

Referenced by `web/src/app/[locale]/layout.tsx`, `web/src/components/CinemasDirectory.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/components/MoviesBrowser.tsx`, `web/src/components/SearchPage.tsx`, `web/src/components/SiteNav.tsx`, `web/test/cinema.test.tsx`, `web/test/movie.test.tsx`, `web/test/nav.test.tsx`.

### [`web/src/features/location/distance.ts`](../../../web/src/features/location/distance.ts)

Client-side distance (plan §9.3 "Location flow").

Definitions include `haversineKm`, `nearestCity`, `sortByDistance`, `formatDistance`.

Uses `web/src/messages/en.ts`, `web/src/messages/format.ts`, `web/src/lib/types.ts`.

Referenced by `web/src/components/CinemasDirectory.tsx`, `web/src/components/DistanceLabel.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/features/location/LocationProvider.tsx`, `web/test/location.test.tsx`.

### [`web/src/features/location/storage.ts`](../../../web/src/features/location/storage.ts)

The saved location (plan §9.3): kept in this browser's localStorage only, never sent anywhere.

Definitions include `STORAGE_KEY`, `LocationSource`, `SavedLocation`, `valid`, `readSaved`, `save`, `clearSaved`, `notify`, `subscribe`, `rawSnapshot`, `parseSaved`.

Uses `web/src/lib/types.ts`.

Referenced by `web/src/features/location/LocationProvider.tsx`, `web/test/cinema.test.tsx`, `web/test/location.test.tsx`, `web/test/movie.test.tsx`, `web/test/search.test.tsx`.

### [`web/src/features/location/useLocation.ts`](../../../web/src/features/location/useLocation.ts)

The location state · must be used inside LocationProvider.

Definitions include `useLocation`.

Uses `web/src/features/location/LocationProvider.tsx`.

Referenced by `web/src/components/CinemasDirectory.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/components/MoviesBrowser.tsx`, `web/src/components/SearchPage.tsx`, `web/src/components/SiteNav.tsx`, `web/test/cinema.test.tsx`, `web/test/location.test.tsx`, `web/test/nav.test.tsx`.

### [`web/src/features/movies/facts.ts`](../../../web/src/features/movies/facts.ts)

Formatting and shared movie presentation helpers.

Definitions include `posterTransitionName`, `runtimeLabel`.

Uses `web/src/messages/en.ts`, `web/src/messages/format.ts`.

Referenced by `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/components/CinemaProgramme.tsx`, `web/src/components/FlightPoster.tsx`, `web/src/components/Hero.tsx`, `web/src/components/MovieCard.tsx`.

### [`web/src/features/movies/filters.ts`](../../../web/src/features/movies/filters.ts)

Client-side movie filters (plan §9.3 "Filters"): genre, language and format, kept in the URL query (?genre=horror&lang=ur&format=3D) and applied in the browser to the city/date payload already loaded.

Definitions include `Filters`, `FILTER_KEYS`, `FilterKey`, `shownGenres`, `label`, `FilterOptions`, `filterOptions`, `parseFilters`, `applyFilters`, `withFilter`, `SORTS`, `Sort`, `parseSort`, `sortMovies`.

Uses `web/src/messages/en.ts`, `web/src/lib/types.ts`.

Referenced by `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/components/CinemaProgramme.tsx`, `web/src/components/CityMovies.tsx`, `web/src/components/Hero.tsx`, `web/src/components/MovieCard.tsx`, `web/src/components/SearchPage.tsx`, `web/src/components/SiteNav.tsx`, `web/src/features/movies/rows.ts`, `web/test/city.test.tsx`.

- `label` — A filter value in the page's language: "Horror", "Urdu or Punjabi", "3D".
- `filterOptions` — The values present in the payload, sorted, for each filter.
- `withFilter` — The query string after setting one parameter (null removes it) · others are kept.

### [`web/src/features/movies/hero.ts`](../../../web/src/features/movies/hero.ts)

Which movie the home and city pages feature (design.md §0.6, M5).

Definitions include `featuredPick`, `HERO_SLIDES`, `featuredPicks`, `NextShow`, `NEXT_SHOWS`, `nextShows`, `before`, `HERO_BACKDROP_MIN_WIDTH`, `hasSharpBackdrop`.

Uses `web/src/lib/images.ts`, `web/src/lib/types.ts`.

Referenced by `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/components/CityView.tsx`, `web/src/components/DetailBackdrop.tsx`, `web/src/components/Hero.tsx`, `web/src/components/HomeRows.tsx`, `web/test/city.test.tsx`.

### [`web/src/features/movies/rows.ts`](../../../web/src/features/movies/rows.ts)

The home and city pages' rows (design.md M19 · owner, 2026-12-17).

Definitions include `NOW_SHOWING_MAX`, `CINEMA_CARDS`, `ThemeRow`, `nowShowing`, `themeRows`, `topCinemas`.

Uses `web/src/lib/types.ts`, `web/src/features/movies/filters.ts`.

Referenced by `web/src/components/HomeRows.tsx`, `web/test/city.test.tsx`.

### [`web/src/features/movies/useSearchableMovies.ts`](../../../web/src/features/movies/useSearchableMovies.ts)

The city's movies (every city's when citySlug is null) for search-as-you-type (nav panel and /search): today's list and tomorrow's, merged (today first, each movie once).

Definitions include `useSearchableMovies`.

Uses `web/src/lib/api.ts`, `web/src/lib/cities.ts`, `web/src/lib/time.ts`, `web/src/lib/types.ts`.

Referenced by `web/src/components/SearchPage.tsx`, `web/src/components/SiteNav.tsx`.

### [`web/src/features/search/match.ts`](../../../web/src/features/search/match.ts)

Search matching in the browser (plan P3-09).

Definitions include `Q_MIN`, `Q_MAX`, `normalizeQuery`, `searchable`, `wordPrefixMatch`, `wordStart`, `matchParts`.

Referenced by `web/src/components/SearchPage.tsx`, `web/src/components/SiteNav.tsx`, `web/test/search.test.tsx`.

### [`web/src/features/time/usePktToday.ts`](../../../web/src/features/time/usePktToday.ts)

How often a page re-reads the PKT date, so an open page moves on at midnight.

Definitions include `DAY_CHECK_MS`, `usePktToday`.

Uses `web/src/lib/time.ts`.

Referenced by `web/src/components/CinemasDirectory.tsx`, `web/src/components/CityMovies.tsx`, `web/src/components/HomeRows.tsx`.

### [`web/src/features/url/useUrlQuery.tsx`](../../../web/src/features/url/useUrlQuery.tsx)

The page URL's query string, for a client view that is pre-rendered on the server.

Definitions include `useUrlQuery`, `QueryReader`.

Referenced by `web/src/components/CinemasDirectory.tsx`, `web/src/components/CityMovies.tsx`, `web/src/components/LanguageSwitch.tsx`, `web/src/components/MoviesBrowser.tsx`.

### [`web/src/lib/api.ts`](../../../web/src/lib/api.ts)

Typed API client (plan §9.2, §9.3).

Definitions include `apiOrigin`, `ApiRequestError`, `getJson`, `serverGet`, `serverGetOrNull`, `browserGet`, `isCity`, `fetchCities`.

Uses `web/src/lib/types.ts`.

Referenced by `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/app/[locale]/cinemas/page.tsx`, `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/app/[locale]/movies/page.tsx`, `web/src/app/[locale]/status/page.tsx`, `web/src/app/sitemap.ts`, `web/src/components/CinemaShowtimes.tsx`, `web/src/components/CinemasDirectory.tsx`, `web/src/components/CityMovies.tsx`, `web/src/components/CityView.tsx`, `web/src/components/HomeRows.tsx`, `web/src/components/MoreMovies.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/components/MoviesBrowser.tsx`, `web/src/components/SearchPage.tsx`, `web/src/components/SiteNav.tsx`, `web/src/features/movies/useSearchableMovies.ts`, `web/test/foundation.test.tsx`.

### [`web/src/lib/area.ts`](../../../web/src/lib/area.ts)

A cinema's area (ui.md §3.8): the first part of its address ("Packages Mall"), else the city name.

Definitions include `areaLabel`.

Referenced by `web/src/components/CinemaShowtimeList.tsx`, `web/src/components/CinemasDirectory.tsx`, `web/src/components/HomeRows.tsx`, `web/src/components/SearchPage.tsx`.

### [`web/src/lib/booking.ts`](../../../web/src/lib/booking.ts)

A cinema's showtimes are stale after this long without a successful full scrape (ui.md §5.5).

Definitions include `STALE_AFTER_MS`.

Referenced by `web/src/components/StaleNote.tsx`.

### [`web/src/lib/chainLogos.ts`](../../../web/src/lib/chainLogos.ts)

The cinema chains' logos (owner, 2026-12-16 · used with the chains' permission), shown above a cinema's name on its page.

Definitions include `ChainLogo`, `CHAIN_LOGOS`, `chainLogo`, `logoDrawSize`.

Referenced by `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/components/CinemaShowtimeList.tsx`, `web/src/components/Ticket.tsx`, `web/test/cinema.test.tsx`.

### [`web/src/lib/cities.ts`](../../../web/src/lib/cities.ts)

City definitions or city response derived from the shared city vocabulary.

Definitions include `cityParam`, `cityAnd`, `moviePageQuery`, `cityNameOf`, `City`, `CITIES`.

Referenced by `web/src/app/[locale]/[city]/page.tsx`, `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/layout.tsx`, `web/src/app/sitemap.ts`, `web/src/components/CinemasDirectory.tsx`, `web/src/components/CityMovies.tsx`, `web/src/components/CityView.tsx`, `web/src/components/Hero.tsx`, `web/src/components/HomeRows.tsx`, `web/src/components/MoreMovies.tsx`, `web/src/components/MovieGrid.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/components/MoviesBrowser.tsx`, `web/src/components/SearchPage.tsx`, `web/src/components/SiteFooter.tsx`, `web/src/components/SiteNav.tsx`, `web/src/features/movies/useSearchableMovies.ts`, `web/src/lib/locale.ts`, `web/src/messages/en.ts`, `web/test/cinema.test.tsx`, `web/test/city.test.tsx`, `web/test/locale.test.tsx`, `web/test/messages.test.ts`, `web/test/movie.test.tsx`, `web/test/nav.test.tsx`, `web/test/search.test.tsx`, `web/test/seo.test.tsx`.

### [`web/src/lib/images.ts`](../../../web/src/lib/images.ts)

Poster and backdrop URLs (plan §11.3.4).

Definitions include `POSTER_WIDTHS`, `PosterWidth`, `PosterRef`, `POSTER_SETS`, `PosterSet`, `imageBase`, `imagesEnabled`, `BackdropRef`, `BACKDROP_WIDTHS`, `BackdropWidth`, `backdropUrl`, `BACKDROP_PHONE_MEDIA`, `BackdropSources`, `backdropSources`, `posterUrl`, `PosterSources`, `posterSources`.

Referenced by `web/src/app/[locale]/layout.tsx`, `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/components/BackdropPicture.tsx`, `web/src/components/CinemaProgramme.tsx`, `web/src/components/DetailBackdrop.tsx`, `web/src/components/Hero.tsx`, `web/src/components/Poster.tsx`, `web/src/components/SiteNav.tsx`, `web/src/features/movies/hero.ts`, `web/src/lib/seo.ts`, `web/src/lib/types.ts`, `web/test/foundation.test.tsx`.

- `POSTER_SETS` — Width sets per use (the per-page budget in plan §11.3.4: w780 only on the movie hero).
- `backdropUrl` — The URL of one backdrop variant, or null (kill switch, no base, or a malformed key).
- `posterUrl` — The URL of one variant, or null (kill switch, no base, or a malformed key).
- `posterSources` — src (the set's smallest width ≥ 342, else its largest) and srcSet, or null.

### [`web/src/lib/locale.ts`](../../../web/src/lib/locale.ts)

The site's two languages (design.md §0.6, M26).

Definitions include `LOCALES`, `Locale`, `isLocale`, `localeOf`, `HTML_LANG`, `URDU_LIVE`, `LANGUAGE_COOKIE`, `urduEnabled`, `splitLocale`, `localPath`, `MISSING`, `HOME_REWRITE`, `localeRewrites`.

Uses `web/src/lib/cities.ts`.

Referenced by `web/next.config.ts`, `web/src/app/[locale]/[city]/page.tsx`, `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/app/[locale]/cinemas/page.tsx`, `web/src/app/[locale]/layout.tsx`, `web/src/app/[locale]/movies/[slug]/not-found.tsx`, `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/app/[locale]/movies/page.tsx`, `web/src/app/[locale]/not-found.tsx`, `web/src/app/[locale]/page.tsx`, `web/src/app/[locale]/privacy/page.tsx`, `web/src/app/[locale]/search/page.tsx`, `web/src/app/[locale]/status/page.tsx`, `web/src/app/[locale]/terms/page.tsx`, `web/src/app/global-error.tsx`, `web/src/components/CityView.tsx`, `web/src/components/LanguageScript.tsx`, `web/src/components/LanguageSwitch.tsx`, `web/src/components/LocaleLink.tsx`, `web/src/components/MovieGone.tsx`, `web/src/components/SearchPage.tsx`, `web/src/components/SiteFooter.tsx`, `web/src/components/SiteNav.tsx`, `web/src/features/locale/LocaleProvider.tsx`, `web/src/features/locale/navigation.ts`, `web/src/lib/seo.ts`, `web/src/messages/index.ts`, `web/test/locale.test.tsx`.

- `localeOf` — The language of a page's params · English when a caller passes none.
- `HTML_LANG` — html lang dir for each language.
- `LANGUAGE_COOKIE` — Remembers the language chosen with the switch (components/LanguageScript.tsx).
- `urduEnabled` — Server and build only: reads the environment.
- `splitLocale` — An address split into its language and the plain (English) address.
- `MISSING` — The page that answers every address the site does not have (404), one per language.
- `FIXED_PAGES` — The pages with a fixed address, as next.config.ts maps them.

### [`web/src/lib/maps.ts`](../../../web/src/lib/maps.ts)

"Directions" link (plan P3-08): Google Maps directions to the cinema (Maps URLs, no API key).

Definitions include `directionsUrl`.

Uses `web/src/lib/types.ts`.

Referenced by `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/test/cinema.test.tsx`.

### [`web/src/lib/seo.ts`](../../../web/src/lib/seo.ts)

SEO helpers (plan §9.3 "SEO", P3-10): absolute URLs from NEXT_PUBLIC_SITE_URL, and schema.org JSON-LD for Movie, MovieTheater and ScreeningEvent.

Definitions include `siteUrl`, `absoluteUrl`, `languageLinks`, `alternatesOf`, `metaDescription`, `JsonLd`, `serializeJsonLd`, `isoDuration`, `movieJsonLd`, `theaterJsonLd`, `MAX_EVENTS`, `screeningEventsJsonLd`.

Uses `web/src/lib/images.ts`, `web/src/lib/locale.ts`, `web/src/lib/types.ts`.

Referenced by `web/src/app/[locale]/[city]/page.tsx`, `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/app/[locale]/cinemas/page.tsx`, `web/src/app/[locale]/layout.tsx`, `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/app/[locale]/movies/page.tsx`, `web/src/app/[locale]/page.tsx`, `web/src/app/[locale]/privacy/page.tsx`, `web/src/app/[locale]/status/page.tsx`, `web/src/app/[locale]/terms/page.tsx`, `web/src/app/robots.ts`, `web/src/app/sitemap.ts`, `web/src/components/JsonLdScript.tsx`, `web/test/seo.test.tsx`.

- `languageLinks` — A page's address in each language, for search engines · x-default is English.
- `alternatesOf` — A page's own address and its pair in the other language (path is the plain address).
- `serializeJsonLd` — Safe inside script type="application/ld+json".
- `isoDuration` — ISO 8601 duration, e.g. 140 min → "PT2H20M".
- `MAX_EVENTS` — At most this many ScreeningEvents per page (a day at one cinema is far below it).

### [`web/src/lib/site.ts`](../../../web/src/lib/site.ts)

Project contact (plan OD8: "contact and data removal" on /about · approved for publication by the owner, 2026-11).

Definitions include `CONTACT_EMAIL`, `SITE_NAME`, `MAIN_ID`, `SEATS_ENABLED`.

Referenced by `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/app/[locale]/cinemas/page.tsx`, `web/src/app/[locale]/error.tsx`, `web/src/app/[locale]/layout.tsx`, `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/app/[locale]/movies/page.tsx`, `web/src/app/[locale]/page.tsx`, `web/src/app/[locale]/privacy/page.tsx`, `web/src/app/[locale]/search/page.tsx`, `web/src/app/[locale]/status/page.tsx`, `web/src/app/[locale]/terms/page.tsx`, `web/src/app/global-error.tsx`, `web/src/components/CityView.tsx`, `web/src/components/Intro.tsx`, `web/src/components/MovieGone.tsx`, `web/src/components/NotFoundView.tsx`, `web/src/components/SeatLine.tsx`, `web/src/components/ShowtimeChip.tsx`, `web/src/components/SiteFooter.tsx`, `web/src/components/SiteNav.tsx`, `web/test/info-pages.test.tsx`.

### [`web/src/lib/time.ts`](../../../web/src/lib/time.ts)

PKT formatting (plan §9.1 "PKT date grouping", §9.3).

Definitions include `PKT_ZONE`, `formatPktTime`, `dayNames`, `formatPktDay`, `formatPktShortDay`, `pktDate`, `addDays`, `lateNightOf`, `asOfLabel`, `nowMs`.

Uses `web/src/messages/en.ts`, `web/src/messages/format.ts`.

Referenced by `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/app/[locale]/cinemas/page.tsx`, `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/app/[locale]/movies/page.tsx`, `web/src/app/[locale]/status/page.tsx`, `web/src/app/sitemap.ts`, `web/src/components/CinemaShowtimes.tsx`, `web/src/components/CinemasDirectory.tsx`, `web/src/components/CityMovies.tsx`, `web/src/components/CityView.tsx`, `web/src/components/DateTabs.tsx`, `web/src/components/Hero.tsx`, `web/src/components/HomeRows.tsx`, `web/src/components/LocationBar.tsx`, `web/src/components/MovieCard.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/components/SeatLine.tsx`, `web/src/components/ShowtimeChip.tsx`, `web/src/components/StaleNote.tsx`, `web/src/components/TomorrowLink.tsx`, `web/src/features/movies/useSearchableMovies.ts`, `web/src/features/time/usePktToday.ts`, `web/test/cinema.test.tsx`, `web/test/city.test.tsx`, `web/test/foundation.test.tsx`, `web/test/messages.test.ts`, `web/test/movie.test.tsx`, `web/test/nav.test.tsx`.

### [`web/src/lib/types.ts`](../../../web/src/lib/types.ts)

API response types (plan §9.1).

Definitions include `LatLng`, `City`, `HealthStatus`, `Cinema`, `Movie`, `SeatStatusValue`, `Showtime`, `Meta`, `Envelope`, `MovieListItem`, `DayInfo`.

Uses `web/src/lib/images.ts`.

Referenced by `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/app/[locale]/cinemas/page.tsx`, `web/src/app/[locale]/e2e/tokens/page.tsx`, `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/app/[locale]/movies/page.tsx`, `web/src/app/[locale]/status/page.tsx`, `web/src/app/sitemap.ts`, `web/src/components/CinemaProgramme.tsx`, `web/src/components/CinemaShowtimeList.tsx`, `web/src/components/CinemaShowtimes.tsx`, `web/src/components/CinemasDirectory.tsx`, `web/src/components/CityMovies.tsx`, `web/src/components/CityView.tsx`, `web/src/components/Hero.tsx`, `web/src/components/HomeRows.tsx`, `web/src/components/MoreMovies.tsx`, `web/src/components/MovieCard.tsx`, `web/src/components/MovieGrid.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/components/MoviesBrowser.tsx`, `web/src/components/SearchPage.tsx`, `web/src/components/SeatLine.tsx`, `web/src/components/ShowtimeChip.tsx`, `web/src/components/ShowtimeGroups.tsx`, `web/src/components/SiteNav.tsx`, `web/src/components/StatusBadge.tsx`, `web/src/features/location/LocationProvider.tsx`, `web/src/features/location/distance.ts`, `web/src/features/location/storage.ts`, `web/src/features/movies/filters.ts`, `web/src/features/movies/hero.ts`, `web/src/features/movies/rows.ts`, `web/src/features/movies/useSearchableMovies.ts`, `web/src/lib/api.ts`, `web/src/lib/maps.ts`, `web/src/lib/seo.ts`, `web/test/cinema-morph.test.tsx`, `web/test/cinema.test.tsx`, `web/test/city.test.tsx`, `web/test/location.test.tsx`, `web/test/movie.test.tsx`, `web/test/search.test.tsx`, `web/test/seo.test.tsx`.

### [`web/src/lib/wadi.ts`](../../../web/src/lib/wadi.ts)

The one set of terms for every Wadi site (rulebook GR-PV-5) · /terms adds to it.

Definitions include `WADI_TERMS_URL`, `WadiSite`, `WADI_SITES`.

Referenced by `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/terms/page.tsx`.

### [`web/src/messages/en.ts`](../../../web/src/messages/en.ts)

Every line the site itself writes, in English (design.md §0.6, M26).

Definitions include `Messages`.

Uses `web/src/lib/cities.ts`, `web/src/messages/types.ts`.

Referenced by `web/e2e/locale.spec.ts`, `web/src/app/[locale]/status/page.tsx`, `web/src/components/CinemaProgramme.tsx`, `web/src/components/DateTabs.tsx`, `web/src/components/LocationBar.tsx`, `web/src/components/ShowtimeChip.tsx`, `web/src/components/ShowtimeGroups.tsx`, `web/src/features/locale/LocaleProvider.tsx`, `web/src/features/location/distance.ts`, `web/src/features/movies/facts.ts`, `web/src/features/movies/filters.ts`, `web/src/lib/time.ts`, `web/src/messages/fallback.ts`, `web/src/messages/index.ts`, `web/src/messages/ur.ts`, `web/test/cinema.test.tsx`, `web/test/city.test.tsx`, `web/test/foundation.test.tsx`, `web/test/location.test.tsx`, `web/test/messages.test.ts`, `web/test/movie.test.tsx`, `web/test/setup.ts`.

### [`web/src/messages/fallback.ts`](../../../web/src/messages/fallback.ts)

The lines useMessages gives outside a LocaleProvider: none.

Uses `web/src/messages/en.ts`.

Referenced by `web/src/features/locale/LocaleProvider.tsx`.

### [`web/src/messages/format.ts`](../../../web/src/messages/format.ts)

Filling in the lines of en.ts and ur.ts.

Definitions include `fill`, `plural`, `rich`.

Referenced by `web/src/app/[locale]/[city]/page.tsx`, `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/app/[locale]/page.tsx`, `web/src/app/[locale]/privacy/page.tsx`, `web/src/app/[locale]/status/page.tsx`, `web/src/app/[locale]/terms/page.tsx`, `web/src/components/CinemaProgramme.tsx`, `web/src/components/CinemaShowtimeList.tsx`, `web/src/components/CinemaShowtimes.tsx`, `web/src/components/CinemasDirectory.tsx`, `web/src/components/CityMovies.tsx`, `web/src/components/DateTabs.tsx`, `web/src/components/Hero.tsx`, `web/src/components/HomeRows.tsx`, `web/src/components/LocationBar.tsx`, `web/src/components/MoreMovies.tsx`, `web/src/components/MovieCard.tsx`, `web/src/components/MovieGrid.tsx`, `web/src/components/MovieRow.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/components/MoviesBrowser.tsx`, `web/src/components/Poster.tsx`, `web/src/components/SearchPage.tsx`, `web/src/components/SeatLine.tsx`, `web/src/components/ShowtimeChip.tsx`, `web/src/components/SiteFooter.tsx`, `web/src/components/SiteNav.tsx`, `web/src/components/StaleNote.tsx`, `web/src/components/Tagline.tsx`, `web/src/components/Ticket.tsx`, `web/src/features/location/distance.ts`, `web/src/features/movies/facts.ts`, `web/src/lib/time.ts`, `web/test/messages.test.ts`.

### [`web/src/messages/index.ts`](../../../web/src/messages/index.ts)

Both languages' lines, for server components only: a client component importing this, or one of the files, would put the lines in the browser's script.

Definitions include `messagesOf`, `pagesOf`.

Uses `web/src/lib/locale.ts`, `web/src/messages/en.ts`, `web/src/messages/pages.en.ts`, `web/src/messages/pages.ur.ts`, `web/src/messages/ur.ts`.

Referenced by `web/src/app/[locale]/[city]/page.tsx`, `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/app/[locale]/cinemas/page.tsx`, `web/src/app/[locale]/layout.tsx`, `web/src/app/[locale]/movies/[slug]/not-found.tsx`, `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/app/[locale]/movies/page.tsx`, `web/src/app/[locale]/not-found.tsx`, `web/src/app/[locale]/page.tsx`, `web/src/app/[locale]/privacy/page.tsx`, `web/src/app/[locale]/search/page.tsx`, `web/src/app/[locale]/status/page.tsx`, `web/src/app/[locale]/terms/page.tsx`, `web/src/components/CityView.tsx`, `web/src/components/SiteFooter.tsx`.

### [`web/src/messages/pages.en.ts`](../../../web/src/messages/pages.en.ts)

The text of single pages, in English: titles for search engines, About, Privacy, Terms, Status, the footer.

Definitions include `Pages`.

Uses `web/src/messages/types.ts`.

Referenced by `web/e2e/locale.spec.ts`, `web/src/components/MovieGone.tsx`, `web/src/messages/index.ts`, `web/src/messages/pages.ur.ts`, `web/test/messages.test.ts`.

### [`web/src/messages/pages.ur.ts`](../../../web/src/messages/pages.ur.ts)

The text of single pages in Urdu: DRAFT, like ur.ts, until the owner has read every line.

Uses `web/src/messages/pages.en.ts`.

Referenced by `web/e2e/locale.spec.ts`, `web/src/messages/index.ts`, `web/test/messages.test.ts`.

- `urPages` — The text of single pages in Urdu: DRAFT, like ur.ts, until the owner has read every line.

### [`web/src/messages/types.ts`](../../../web/src/messages/types.ts)

A messages object's shape with its texts and numbers widened, keys and nesting kept.

Definitions include `Widen`.

Referenced by `web/src/messages/en.ts`, `web/src/messages/pages.en.ts`.

### [`web/src/messages/ur.ts`](../../../web/src/messages/ur.ts)

The site's lines in Urdu (design.md §0.6, M26).

Uses `web/src/messages/en.ts`.

Referenced by `web/e2e/locale.spec.ts`, `web/src/messages/index.ts`, `web/test/locale.test.tsx`, `web/test/messages.test.ts`.

### [`web/tsconfig.json`](../../../web/tsconfig.json)

TypeScript compiler settings for this package.

### [`web/vitest.config.mts`](../../../web/vitest.config.mts)

React test environment and setup for Vitest.

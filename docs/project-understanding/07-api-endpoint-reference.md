# 07 · All twelve read endpoints

An endpoint is one named question the website can ask. Use this catalog to trace a button or page back to its database read. The paths below are the GET handlers in [app.ts](../../api/src/app.ts). Each heading links to the router's inline handler. Examples are synthetic, with the clock fixed at noon UTC on 28 December. The long IDs illustrate shape only. Each JSON sample is the **data** part of this common success body.

```json
{"data":[],"meta":{"generatedAt":"2026-12-28T12:00:00.000Z"}}
```

## Rules for every entry

- [Request processing](06-backend-and-api.md) applies to every route. The logger, Helmet and CORS run before [policy](../../api/src/policies.ts), which applies query validation, caching headers and, except for health, a data tag. Unknown or repeated fields and malformed query values produce 400 before a database read. Example error body follows. Unexpected handler errors return 500 with code `internal`. Missing routes use 404 `not_found`. Errors are uncached.
- A city must be an exact [bundled slug](../../api/src/lib/cities.ts). Omission means all cities on routes accepting city. A slug or id has at most 80 lowercase ASCII letters, digits and internal single hyphens. Invalid path values give 404. Query versions give 400.
- [dateParam](../../api/src/lib/params.ts) accepts a real YYYY-MM-DD from yesterday through today +14 inclusive in Pakistan time. Omission means today. [showtimeWindow](../../api/src/routes/movies.ts) starts at the later of now and local midnight and ends before the next midnight. Yesterday is accepted to tolerate a request crossing midnight and yields no shows. The 28th begins at 19:00 UTC on the 27th. [Date helpers](../../api/src/lib/dates.ts) apply a fixed five-hour offset.
- Cache labels express requested edge behavior. **Hour** means 3,600 seconds. **Directory** adds 86,400 seconds of stale reuse during refresh to that hour. **Schedule** means 300 seconds fresh, 600 during refresh, 86,400 on error. For a schedule URL without date, the browser lifetime and combined freshness and refresh window are shortened to Pakistan midnight. The error allowance stays unchanged. Other cacheable responses request 60 seconds in browsers. Matching If-None-Match can give 304 with no body after the handler builds its answer. An edge hit can bypass Express entirely. [Implementation](../../api/src/middleware/cacheHeaders.ts).
- The [serializers](../../api/src/lib/serialize.ts) and [field dictionary](09-database-and-data-model.md) explain optional fields beyond these minimal examples. IDs become strings and times become UTC text. Cinema health and seat visibility are separate. The API hides seat details unless `MOVIESPK_SEATS_ENABLED` equals the exact string `true`. List caps have no page token.

```json
{"error":{"code":"bad_request","message":"Invalid query parameters","details":[{"path":"q","message":"q must be 2-40 characters"}]}}
```

## [GET /api/v1/health](../../api/src/routes/health.ts)

**No query · no-store**

Operations and health probes can distinguish an available service from one that cannot reach MongoDB. `healthRouter` calls `pingDb` on the selected database with a two-second deadline. No collection is read. A timeout, missing configuration or failed ping returns **503** with `status=degraded`, `db=down` in the normal data envelope. No conditional response tag.

`GET /api/v1/health`

```json
{
  "status": "ok",
  "db": "ok",
  "version": "0.1.0"
}
```

## [GET /api/v1/cities](../../api/src/routes/cities.ts)

**No query · directory**

`citiesRouter` returns the eleven bundled [CITIES](../../api/src/lib/cities.ts) in source order. There is no database, filtering or row cap. `fetchCities` in the web API helper can read it. The picker also has a bundled copy and does not require this request. One illustrative item is shown.

`GET /api/v1/cities`

```json
[
  {
    "slug": "lahore",
    "name": "Lahore",
    "center": {
      "lat": 31.52,
      "lng": 74.35
    },
    "defaultRadiusKm": 25
  }
]
```

## [GET /api/v1/cinemas](../../api/src/routes/cinemas.ts)

**Optional city · directory**

`cinemasRouter` finds enabled records in `cinemas`, filters by city if supplied, orders by name and takes 200. `cinemaItem` transforms each. `scrapedAt` adds the latest available lastScrapedAt to metadata as dataAsOf. CityView, CinemasDirectory's server page, About, navigation, search and the sitemap use this resource.

`GET /api/v1/cinemas?city=lahore`

```json
[
  {
    "id": "sample-hall",
    "chain": "Sample",
    "name": "Sample Hall",
    "city": "lahore",
    "address": "1 Example St",
    "websiteUrl": "https://example.org",
    "facilities": [],
    "seatsEnabled": false,
    "health": {
      "status": "unknown"
    },
    "location": {
      "lat": 31.52,
      "lng": 74.35
    }
  }
]
```

## [GET /api/v1/cinemas/nearby](../../api/src/routes/cinemas.ts)

**Required lat and lng · optional radiusKm and limit · hour**

This route precedes the generic id handler in `cinemasRouter`. Latitude must be 23.6–37.1 and longitude 60.8–77.9, at most two decimal places in multiples of 0.05 degrees. Radius choices are 5, 10, 25 (default) and 50 km. Limit is one or two digits, 1–50, default 20. Unsnapped input gets 400. The `cinemas` pipeline starts with spherical `$geoNear` on a point in longitude-first order, restricts to enabled cinemas within radius times 1,000 metres and limits nearest first. `cinemaItem` gains distanceKm rounded to a tenth. A missing spatial index can produce 500. No caller found in web/src. The site's location experience is separate.

`GET /api/v1/cinemas/nearby?lat=31.50&lng=74.35&radiusKm=25&limit=20`

```json
[
  {
    "id": "sample-hall",
    "chain": "Sample",
    "name": "Sample Hall",
    "city": "lahore",
    "address": "1 Example St",
    "websiteUrl": "https://example.org",
    "facilities": [],
    "seatsEnabled": false,
    "health": {
      "status": "unknown"
    },
    "location": {
      "lat": 31.52,
      "lng": 74.35
    },
    "distanceKm": 2.2
  }
]
```

## [GET /api/v1/cinemas/:id](../../api/src/routes/cinemas.ts)

**Required id · no query · hour**

`cinemasRouter` calls `enabledCinema` to find one `cinemas` record by _id and enabled=true. Bad, missing or disabled cinema returns 404. A hit becomes `cinemaItem` with optional dataAsOf from lastScrapedAt. Available to API consumers. The web cinema page instead loads the directory and grouped shows.

`GET /api/v1/cinemas/sample-hall`

```json
{
  "id": "sample-hall",
  "chain": "Sample",
  "name": "Sample Hall",
  "city": "lahore",
  "address": "1 Example St",
  "websiteUrl": "https://example.org",
  "facilities": [],
  "seatsEnabled": false,
  "health": {
    "status": "unknown"
  },
  "location": {
    "lat": 31.52,
    "lng": 74.35
  }
}
```

## [GET /api/v1/cinemas/:id/showtimes](../../api/src/routes/cinemas.ts)

**Required id · optional date · schedule**

The cinema page and CinemaShowtimes use this. `cinemasRouter` first calls `enabledCinema` with the same 404 rules. From `showtimes` it takes up to 300 active rows for this cinema in the date window, ordered by startsAt then _id. It groups by movieId, then fetches those `movies` by _id in title order. Each result pairs `movieItem` with the group's `showtimeItem` list. A dangling movie reference has no group in the result. A known venue without shows returns movies=[]. Optional dataAsOf comes from the venue.

`GET /api/v1/cinemas/sample-hall/showtimes?date=2026-12-28`

```json
{
  "cinema": {
    "id": "sample-hall",
    "chain": "Sample",
    "name": "Sample Hall",
    "city": "lahore",
    "address": "1 Example St",
    "websiteUrl": "https://example.org",
    "facilities": [],
    "seatsEnabled": false,
    "health": {
      "status": "unknown"
    },
    "location": {
      "lat": 31.52,
      "lng": 74.35
    }
  },
  "date": "2026-12-28",
  "movies": [
    {
      "movie": {
        "id": "111111111111111111111111",
        "slug": "sample-film",
        "title": "Sample Film",
        "genres": [],
        "languages": [
          "ur"
        ],
        "rating": {},
        "poster": null,
        "matchStatus": "unmatched",
        "nowShowing": true
      },
      "showtimes": [
        {
          "id": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          "cinemaId": "sample-hall",
          "movieId": "111111111111111111111111",
          "startsAt": "2026-12-28T14:00:00.000Z",
          "format": "2D",
          "language": "ur",
          "seats": {
            "status": "unknown"
          },
          "status": "active",
          "cinema": {
            "name": "Sample Hall",
            "city": "lahore"
          },
          "movie": {
            "title": "Sample Film",
            "slug": "sample-film",
            "posterKey": null,
            "genres": []
          }
        }
      ]
    }
  ]
}
```

## [GET /api/v1/movies](../../api/src/routes/movies.ts)

**Optional city and date · schedule**

CityView, CityMovies, HomeRows, MoreMovies, the movies and cinemas directories, useSearchableMovies and the sitemap need the day's films. `moviesRouter` gets enabled `cinemas` IDs via `enabledCinemaIds`. In `showtimes`, `$match` keeps active shows at those venues in the window. `$group` builds one result per movieId, collecting distinct formats, languages and cinemaIds and the earliest startsAt. It fetches matching `movies` sorted by title, capped at 200. `mergeLanguages` unions and sorts stored and scoped show languages. Each `movieItem` also gains sorted formats, sorted cinemaIds and nextStartsAt when available. No independent nowShowing filter.

`GET /api/v1/movies?city=lahore&date=2026-12-28`

```json
[
  {
    "id": "111111111111111111111111",
    "slug": "sample-film",
    "title": "Sample Film",
    "genres": [],
    "languages": [
      "ur"
    ],
    "rating": {},
    "poster": null,
    "matchStatus": "unmatched",
    "nowShowing": true,
    "formats": [
      "2D"
    ],
    "cinemaIds": [
      "sample-hall"
    ],
    "nextStartsAt": "2026-12-28T14:00:00.000Z"
  }
]
```

## [GET /api/v1/movies/:slug](../../api/src/routes/movies.ts)

**Required slug · no query · hour**

The movie page uses `moviesRouter` to find one `movies` record by slug. Unknown or invalid gives 404. A known film remains readable with no shows. Given all enabled `cinemas` IDs, it asks `showtimes` for distinct languages across this film's active shows from now onwards, with no day ceiling. `mergeLanguages` combines them with stored languages in `movieItem`.

`GET /api/v1/movies/sample-film`

```json
{
  "id": "111111111111111111111111",
  "slug": "sample-film",
  "title": "Sample Film",
  "genres": [],
  "languages": [
    "ur"
  ],
  "rating": {},
  "poster": null,
  "matchStatus": "unmatched",
  "nowShowing": true
}
```

## [GET /api/v1/movies/:slug/showtimes](../../api/src/routes/movies.ts)

**Required slug · optional city and date · schedule**

CityView, the movie page and MovieShowtimes use this. `moviesRouter` reads `movies` by slug (404 as above), reads enabled `cinemas` for the scope sorted by city then name, and reads active `showtimes` by movieId, those cinema IDs and time window. It sorts by startsAt then _id and caps the entire set at 300 before grouping by cinemaId. Only venues with shows appear. Without city, the response omits that key. A valid movie can return cinemas=[]. This route uses the stored movie languages.

`GET /api/v1/movies/sample-film/showtimes?city=lahore&date=2026-12-28`

```json
{
  "movie": {
    "id": "111111111111111111111111",
    "slug": "sample-film",
    "title": "Sample Film",
    "genres": [],
    "languages": [
      "ur"
    ],
    "rating": {},
    "poster": null,
    "matchStatus": "unmatched",
    "nowShowing": true
  },
  "city": "lahore",
  "date": "2026-12-28",
  "cinemas": [
    {
      "cinema": {
        "id": "sample-hall",
        "chain": "Sample",
        "name": "Sample Hall",
        "city": "lahore",
        "address": "1 Example St",
        "websiteUrl": "https://example.org",
        "facilities": [],
        "seatsEnabled": false,
        "health": {
          "status": "unknown"
        },
        "location": {
          "lat": 31.52,
          "lng": 74.35
        }
      },
      "showtimes": [
        {
          "id": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          "cinemaId": "sample-hall",
          "movieId": "111111111111111111111111",
          "startsAt": "2026-12-28T14:00:00.000Z",
          "format": "2D",
          "language": "ur",
          "seats": {
            "status": "unknown"
          },
          "status": "active",
          "cinema": {
            "name": "Sample Hall",
            "city": "lahore"
          },
          "movie": {
            "title": "Sample Film",
            "slug": "sample-film",
            "posterKey": null,
            "genres": []
          }
        }
      ]
    }
  ]
}
```

## [GET /api/v1/days](../../api/src/routes/days.ts)

**Optional city, movie slug and cinema id, combinable · schedule**

`daysRouter` supplies the day strip in the movie and directory pages, MoviesBrowser and MovieShowtimes. It finds enabled `cinemas` IDs matching city and/or cinema, then optionally resolves `movies.slug`. No venues or unknown movie gives []. Badly formed query slug gives 400. It matches active `showtimes` from now until the exclusive end of day +14 and filters by those IDs. It groups by date formatted in +05:00, collects distinct movie and cinema IDs, projects set sizes and sorts ascending. At most 15 dates by range, with no zero-count placeholders.

`GET /api/v1/days?movie=sample-film&city=lahore`

```json
[
  {
    "date": "2026-12-28",
    "movies": 1,
    "cinemas": 1
  }
]
```

## [GET /api/v1/search](../../api/src/routes/search.ts)

**Required q · optional city · 600 seconds**

SearchPage and SiteNav can call `searchRouter`. It trims, collapses whitespace and lowercases q before enforcing 2–40 characters. It takes enabled `cinemas` IDs in scope, then distinct movieId values from active `showtimes` starting now or later. In `movies` it tries text search on title and originalTitle ordered by text score, then escaped case-insensitive `wordPrefix` on title ordered alphabetically. Both reads are limited to ten. It takes text hits first, drops duplicate IDs and stops at ten movies. Up to ten enabled cinema names matching the prefix come separately in name order, even without shows. No day selection. A missing text index can fail the whole request before prefix matching.

`GET /api/v1/search?q=Sample&city=lahore`

```json
{
  "query": "sample",
  "movies": [
    {
      "id": "111111111111111111111111",
      "slug": "sample-film",
      "title": "Sample Film",
      "genres": [],
      "languages": [
        "ur"
      ],
      "rating": {},
      "poster": null,
      "matchStatus": "unmatched",
      "nowShowing": true
    }
  ],
  "cinemas": [
    {
      "id": "sample-hall",
      "chain": "Sample",
      "name": "Sample Hall",
      "city": "lahore",
      "address": "1 Example St",
      "websiteUrl": "https://example.org",
      "facilities": [],
      "seatsEnabled": false,
      "health": {
        "status": "unknown"
      },
      "location": {
        "lat": 31.52,
        "lng": 74.35
      }
    }
  ]
}
```

## [GET /api/v1/status](../../api/src/routes/status.ts)

**No query · 300 seconds**

The status page uses `statusRouter`. It sorts enabled `cinemas` by city and name. For each, a parallel `scrape_runs` lookup by cinemaId takes the newest seven by startedAt. `runItem` keeps job, status, start, optional finish and at most three errors. Type is limited to 60 characters, `summarize` collapses whitespace and truncates to 120 including the ellipsis. The separate URL field is omitted. Cinema status falls back to unknown. Optional lastSuccessAt and lastScrapedAt describe that cinema. The latest lastScrapedAt supplies optional dataAsOf. A failed lookup rejects the combined request.

`GET /api/v1/status`

```json
[
  {
    "id": "sample-hall",
    "name": "Sample Hall",
    "city": "lahore",
    "status": "unknown",
    "runs": []
  }
]
```

# Express service

Express mounts routers through app.ts. Changes can alter all response consumers even across a network boundary. See [endpoint details](../07-api-endpoint-reference.md).

[Reading key and cross-reference limits](README.md) · 34 paths

### [`api/.prettierrc.json`](../../../api/.prettierrc.json)

Style settings checked in CI by Prettier.

### [`api/eslint.config.js`](../../../api/eslint.config.js)

Code quality rules used by npm run lint.

### [`api/package-lock.json`](../../../api/package-lock.json)

Generated npm dependency tree and integrity information used by npm ci.

### [`api/package.json`](../../../api/package.json)

npm entry points, package identity and dependency ranges for this directory.

### [`api/scripts/dev-mongo.mjs`](../../../api/scripts/dev-mongo.mjs)

Launch a development MongoDB process on loopback.

### [`api/src/app.ts`](../../../api/src/app.ts)

Build Express application, order middleware and mount routers.

Uses `api/src/lib/log.ts`, `api/src/middleware/cors.ts`, `api/src/middleware/errorHandler.ts`, `api/src/routes/cinemas.ts`, `api/src/routes/cities.ts`, `api/src/routes/days.ts`, `api/src/routes/health.ts`, `api/src/routes/movies.ts`, `api/src/routes/search.ts`, `api/src/routes/status.ts`.

Referenced by `api/src/server.ts`, `api/test/cities.test.ts`, `api/test/endpoints.test.ts`, `api/test/health.test.ts`, `api/test/p3-endpoints.test.ts`, `api/test/policies.test.ts`, `api/test/skeleton.test.ts`.

### [`api/src/db.ts`](../../../api/src/db.ts)

One module-level client promise reused across invocations (plan §9.2 "DB"), using the read-only API user.

Definitions include `CLIENT_OPTIONS`, `PING_TIMEOUT_MS`, `DbConfigError`, `getClient`, `getDb`, `dbAccess`, `pingDb`, `resetDb`.

Referenced by `api/src/routes/cinemas.ts`, `api/src/routes/days.ts`, `api/src/routes/health.ts`, `api/src/routes/movies.ts`, `api/src/routes/search.ts`, `api/src/routes/status.ts`, `api/test/endpoints.test.ts`, `api/test/health.test.ts`, `api/test/p3-endpoints.test.ts`, `api/test/policies.test.ts`, `api/test/skeleton.test.ts`.

### [`api/src/lib/cities.ts`](../../../api/src/lib/cities.ts)

City definitions or city response derived from the shared city vocabulary.

Definitions include `City`, `CITIES`.

Referenced by `api/src/lib/params.ts`, `api/src/routes/cities.ts`, `api/test/cities.test.ts`.

### [`api/src/lib/dates.ts`](../../../api/src/lib/dates.ts)

PKT date helpers (plan §9.1 "PKT date grouping").

Definitions include `PKT_OFFSET_MS`, `pktDate`, `isIsoDate`, `addDays`, `pktDayRange`, `secondsToPktMidnight`.

Referenced by `api/src/lib/params.ts`, `api/src/middleware/cacheHeaders.ts`, `api/src/routes/days.ts`, `api/src/routes/movies.ts`, `api/test/endpoints.test.ts`, `api/test/p3-endpoints.test.ts`, `api/test/policies.test.ts`, `api/test/skeleton.test.ts`.

### [`api/src/lib/errors.ts`](../../../api/src/lib/errors.ts)

API errors in the standard envelope {error: {code, message, details?}} (plan §9.1).

Definitions include `ApiError`, `badRequest`, `notFoundError`, `internalError`.

Referenced by `api/src/lib/params.ts`, `api/src/middleware/errorHandler.ts`, `api/src/middleware/validate.ts`, `api/src/routes/cinemas.ts`, `api/src/routes/movies.ts`, `api/test/skeleton.test.ts`.

### [`api/src/lib/geo.ts`](../../../api/src/lib/geo.ts)

The one place where stored GeoJSON becomes API coordinates (plan §9.1 "Location format").

Definitions include `GeoPoint`, `LatLng`, `toLatLng`.

Referenced by `api/src/lib/serialize.ts`.

### [`api/src/lib/log.ts`](../../../api/src/lib/log.ts)

pino logger with a request ID (plan §9.2 "Logging").

Definitions include `logger`, `requestLogger`.

Referenced by `api/src/app.ts`, `api/src/middleware/errorHandler.ts`, `api/test/skeleton.test.ts`.

### [`api/src/lib/params.ts`](../../../api/src/lib/params.ts)

Query parameters shared by the endpoints (plan §9.1).

Definitions include `MAX_DAYS_AHEAD`, `CityParam`, `dateParam`, `SLUG`, `slugOr404`.

Uses `api/src/lib/cities.ts`, `api/src/lib/dates.ts`, `api/src/lib/errors.ts`.

Referenced by `api/src/policies.ts`, `api/src/routes/cinemas.ts`, `api/src/routes/days.ts`, `api/src/routes/movies.ts`.

### [`api/src/lib/serialize.ts`](../../../api/src/lib/serialize.ts)

Stored documents → API items (plan §9.1).

Definitions include `pick`, `cinemaItem`, `movieItem`, `showtimeItem`.

Uses `api/src/lib/geo.ts`.

Referenced by `api/src/routes/cinemas.ts`, `api/src/routes/movies.ts`, `api/src/routes/search.ts`, `api/test/seats.test.ts`.

### [`api/src/middleware/cacheHeaders.ts`](../../../api/src/middleware/cacheHeaders.ts)

Edge cache policy for one route (plan §9.1, §9.2).

Definitions include `CachePolicy`, `cdnValue`, `cacheHeaders`, `noStore`.

Uses `api/src/lib/dates.ts`.

Referenced by `api/src/policies.ts`.

### [`api/src/middleware/cors.ts`](../../../api/src/middleware/cors.ts)

CORS for a read-only GET API (plan §9.2): only origins listed in CORS_ALLOWED_ORIGINS (comma-separated) get Access-Control-Allow-Origin.

Definitions include `cors`.

Referenced by `api/src/app.ts`, `api/test/skeleton.test.ts`.

### [`api/src/middleware/errorHandler.ts`](../../../api/src/middleware/errorHandler.ts)

Remove cache headers on failures and produce uniform public error bodies.

Definitions include `notFound`, `errorHandler`.

Uses `api/src/lib/errors.ts`, `api/src/lib/log.ts`.

Referenced by `api/src/app.ts`, `api/test/skeleton.test.ts`.

### [`api/src/middleware/etag.ts`](../../../api/src/middleware/etag.ts)

Conditional response using a data tag to avoid retransmitting unchanged content.

Definitions include `dataTag`, `matches`, `etag`.

Referenced by `api/src/policies.ts`.

### [`api/src/middleware/validate.ts`](../../../api/src/middleware/validate.ts)

Validate req.query with a strict Zod schema (plan §9.1: unknown parameters → 400).

Definitions include `validateQuery`.

Uses `api/src/lib/errors.ts`.

Referenced by `api/src/policies.ts`.

### [`api/src/policies.ts`](../../../api/src/policies.ts)

The one table of route policies (plan P3-02, §9.1, §9.2): for every route its strict query schema (unknown parameters → 400 before any database call), its edge cache policy (emitted as Vercel-CDN-Cache-Control), and its payload cap.

Definitions include `RoutePolicy`, `snapped`, `CinemasQuery`, `NearbyQuery`, `DateQuery`, `CityDateQuery`, `DaysQuery`, `SearchQuery`, `POLICIES`, `RouteKey`, `capOf`, `policy`.

Uses `api/src/lib/params.ts`, `api/src/middleware/cacheHeaders.ts`, `api/src/middleware/etag.ts`, `api/src/middleware/validate.ts`, `api/src/schemas/vocab.ts`.

Referenced by `api/src/routes/cinemas.ts`, `api/src/routes/cities.ts`, `api/src/routes/days.ts`, `api/src/routes/health.ts`, `api/src/routes/movies.ts`, `api/src/routes/search.ts`, `api/src/routes/status.ts`, `api/test/policies.test.ts`.

- `snapped` — A coordinate on the 0.05° grid: at most 2 decimals, a multiple of 0.05, in bounds.
- `CityDateQuery` — A day's listings, in one city or (no city) in every city: the site's "All cities".
- `SlugParam` — A slug or cinema id in a query: the path rule (SLUG), at most 80 characters.
- `DaysQuery` — The days with shows, in a city (or every city), for one movie or one cinema if given.
- `SHOWTIMES` — Routes whose answer without date is today's: cut to end at 00:00 PKT (see today).
- `capOf` — Payload cap of a route (throws for a route without one: a programming error).
- `policy` — The middleware for a route: validate the query, set cache headers, then a data ETag.

### [`api/src/routes/cinemas.ts`](../../../api/src/routes/cinemas.ts)

Cinema endpoints (plan §9.1): - GET /api/v1/cinemas?city: every enabled cinema.

Definitions include `cinemasRouter`, `enabledCinema`.

Uses `api/src/db.ts`, `api/src/lib/errors.ts`, `api/src/lib/params.ts`, `api/src/lib/serialize.ts`, `api/src/policies.ts`, `api/src/routes/movies.ts`.

Referenced by `api/src/app.ts`.

### [`api/src/routes/cities.ts`](../../../api/src/routes/cities.ts)

City definitions or city response derived from the shared city vocabulary.

Definitions include `citiesRouter`.

Uses `api/src/lib/cities.ts`, `api/src/policies.ts`.

Referenced by `api/src/app.ts`.

### [`api/src/routes/days.ts`](../../../api/src/routes/days.ts)

Lists schedule dates for day selection.

Definitions include `daysRouter`.

Uses `api/src/db.ts`, `api/src/lib/dates.ts`, `api/src/lib/params.ts`, `api/src/policies.ts`.

Referenced by `api/src/app.ts`.

### [`api/src/routes/health.ts`](../../../api/src/routes/health.ts)

Liveness and database probe for monitoring.

Definitions include `API_VERSION`, `healthRouter`.

Uses `api/src/db.ts`, `api/src/policies.ts`.

Referenced by `api/src/app.ts`.

### [`api/src/routes/movies.ts`](../../../api/src/routes/movies.ts)

GET /api/v1/movies?city&date, GET /api/v1/movies/:slug (detail, edge 1 h) and GET /api/v1/movies/:slug/showtimes?city&date (plan §9.1).

Definitions include `moviesRouter`, `MAX_SHOWTIMES`, `showtimeWindow`, `mergeLanguages`, `enabledCinemaIds`.

Uses `api/src/db.ts`, `api/src/lib/dates.ts`, `api/src/lib/errors.ts`, `api/src/lib/params.ts`, `api/src/lib/serialize.ts`, `api/src/policies.ts`.

Referenced by `api/src/app.ts`, `api/src/routes/cinemas.ts`, `api/test/endpoints.test.ts`.

- `cinemaFilter` — Enabled cinemas in city, or in every city.
- `mergeLanguages` — The stored languages and the shows' languages, once each, sorted.

### [`api/src/routes/search.ts`](../../../api/src/routes/search.ts)

GET /api/v1/search?q&city (plan §9.1).

Definitions include `searchRouter`, `MAX_EACH`.

Uses `api/src/db.ts`, `api/src/lib/serialize.ts`, `api/src/policies.ts`.

Referenced by `api/src/app.ts`.

### [`api/src/routes/status.ts`](../../../api/src/routes/status.ts)

Public cinema freshness and status projection.

Definitions include `statusRouter`, `RUNS_PER_CINEMA`, `SUMMARY_MAX`, `summarize`, `runItem`.

Uses `api/src/db.ts`, `api/src/policies.ts`.

Referenced by `api/src/app.ts`.

### [`api/src/schemas/contract.ts`](../../../api/src/schemas/contract.ts)

Zod schemas for validating stored documents and public structures in contract tests.

Definitions include `UtcDateTime`, `IsoDate`, `Slug`, `ObjectIdHex`, `Url`, `PosterKey`, `BackdropKey`, `Latitude`, `Longitude`, `Genre`, `Language`, `Format`, `LatLng`, `GeoPoint`, `CinemaHealth`, `SeatStatus`, `City`, `Cinema`, `CinemaResponse`, `Poster`, `Backdrop`, `Movie`, `Showtime`, `ScrapeRun`, `Meta`, `Envelope`, `ErrorResponse`, `CONTRACT_SCHEMAS`.

Uses `api/src/schemas/vocab.ts`.

Referenced by `api/src/schemas/responses.ts`, `api/test/cities.test.ts`, `api/test/contract.test.ts`, `api/test/endpoints.test.ts`.

- `Cinema` — Stored cinemas document (GeoJSON location).
- `CinemaResponse` — Cinema item returned by the API ({lat, lng} location).
- `CONTRACT_SCHEMAS` — Contract type name (shared/schemas/Name.json) → Zod schema.

### [`api/src/schemas/responses.ts`](../../../api/src/schemas/responses.ts)

Response bodies of the P3-01 endpoints (plan §9.1), built from the shared entity schemas.

Definitions include `envelope`, `NearbyResponse`, `CinemaDetailResponse`, `CinemaShowtimesResponse`, `MovieDetailResponse`, `SearchResponse`, `StatusRun`, `StatusResponse`.

Uses `api/src/schemas/contract.ts`, `api/src/schemas/vocab.ts`.

Referenced by `api/test/p3-endpoints.test.ts`.

### [`api/src/schemas/vocab.ts`](../../../api/src/schemas/vocab.ts)

shared/constants file stem → the values declared here.

Definitions include `FORMATS`, `SEAT_STATUSES`, `MATCH_STATUSES`, `RUN_STATUSES`, `HEALTH_STATUSES`, `JOBS`, `SHOWTIME_STATUSES`, `ALIAS_SOURCES`, `RADIUS_KM`, `GENRES`, `LANGUAGES`, `RESERVED_PATHS`, `POSTER_WIDTHS`, `POSTER_KEY_PATTERN`, `BACKDROP_WIDTHS`, `BACKDROP_KEY_PATTERN`, `BOUNDS`, `VOCABULARIES`.

Referenced by `api/src/policies.ts`, `api/src/schemas/contract.ts`, `api/src/schemas/responses.ts`, `api/test/contract.test.ts`.

### [`api/src/server.ts`](../../../api/src/server.ts)

Local HTTP listener around the Express app.

Uses `api/src/app.ts`.

### [`api/tsconfig.build.json`](../../../api/tsconfig.build.json)

API output compiler settings for npm run build.

### [`api/tsconfig.json`](../../../api/tsconfig.json)

TypeScript compiler settings for this package.

### [`api/vitest.config.ts`](../../../api/vitest.config.ts)

Vitest suite selection and execution settings.

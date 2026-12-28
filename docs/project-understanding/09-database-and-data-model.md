# 09 · The database behind a cinema listing

A database keeps information available after a scraper stops. Cinema Ki Wadi can answer thousands of questions about a film from one saved programme. MongoDB keeps related values together in a **document**, such as one showing with a time, movie and cinema. Each value has a name called a **field**. A **collection** groups documents of one kind. A named database groups collections. A **cluster** hosts databases. Atlas is MongoDB's hosted service. A developer can also use the same database software locally.

A document's unique key is `_id`. Some are strings chosen by the project. Others are MongoDB ObjectIds, 12-byte identifiers displayed as 24 hexadecimal characters. An index is an extra lookup structure MongoDB maintains to find records faster or reject duplicates. These structures also take storage and work to maintain.

```mermaid
flowchart LR
  YAML[Cinema configuration] --> C[cinemas]
  C -->|cinemaId| S[showtimes]
  M[movies] -->|movieId| S
  A[movie_aliases] -->|TMDB number or local key| M
  C -->|cinemaId| R[scrape_runs]
  R -->|summary| C
  M -->|image keys| I[R2 objects]
  K[Canary job] --> R
```

Start with a showing. Its cinemaId leads to a venue, and its movieId leads to the film. Different spellings can lead to one movie. Each cinema has a short health summary and separate history records. Image references identify files elsewhere. These links are maintained by code. The initialization script does not create cross-collection constraints.

## Which database and which user?

A connection string tells a driver how to reach a server and may carry private credentials. `MONGODB_DB` selects a database separately. The names below describe code, intended targets and past records. No live credentials, grants, cluster settings, documents or indexes were inspected.

| Context | Evidence and behavior |
|---|---|
| Production and development | [Infrastructure](../infrastructure.md) names `moviespk` and `moviespk_dev`. [Security review §2](../security.md) records a shared scraper identity with write access across both and an API reader across both. This differs from the separate dev user in [the environment design](../../architecture.md). A name mix-up can select real data. |
| Local | [Compose](../../docker-compose.yml) runs MongoDB 7 on loopback port 27017 with a persistent volume. [dev-mongo](../../api/scripts/dev-mongo.mjs) alternatively starts temporary 7.0.14 on `MONGO_PORT` or 27017 and can download a binary. Local authentication settings need separate verification. |
| Tests and recovery | API tests name `moviespk_test_dev`, `moviespk_p3_dev` and `moviespk_policies_dev`. [Scraper CI](../../.github/workflows/ci-scraper.yml) sets `moviespk_ci_dev`. [Integration setup](../../scraper/tests/integration/conftest.py) creates `moviespk_test_<random>_dev`. Restore tests use `moviespk_restore_test_<random>`, with `moviespk_restore_test` as the [runbook](../runbook.md) example. These are scratch names. |
| Administrative operations | [connect](../../scraper/src/moviespk_scraper/db/client.py) uses the client's admin context for ping. No listings reside there in this implementation. [Historical capacity notes](../capacity.md) mention sample_mflix as unrelated sample data. |

[API database client](../../api/src/db.ts) reads `MONGODB_URI_API` on first use. A shared promise lets concurrent requests within one process await the same connection. On initial connection failure the promise is cleared so the next request can try again. The driver keeps a pool of reusable connections with minimum zero, maximum five, idle timeout 60 seconds and server selection timeout five seconds. More processes can create more pools. `resetDb` closes the test client. Health races a ping against two seconds. That limits waiting for the HTTP answer without cancelling the underlying operation. Other database routes normally return 500 for driver failures. The city list remains independent.

[Scraper client](../../scraper/src/moviespk_scraper/db/client.py) requires `MONGODB_URI_SCRAPER` and the database name, uses timezone-aware dates, maximum pool size five and a five-second server selection window. It pings before proceeding. Failed ping closes the client and raises DatabaseUnavailableError. An offline fixture run does not need Atlas. A failed writer may leave no new run row, so check the job log as well.

## Document dictionary

The following five collections come from [repositories.py](../../scraper/src/moviespk_scraper/db/repositories.py). Fields describe the regular writer. **?** means conditional or optional. Text is the default type unless specified. Dates are MongoDB dates except where described. Examples use plain JSON with synthetic dates and IDs represented as strings for readability. Their IDs illustrate format only. Shared API contracts describe only part of the storage model. The index script creates no database schema validator.

### cinemas · one configured venue

[cinema_update and sync_cinemas](../../scraper/src/moviespk_scraper/pipeline/sync_cinemas.py) copy [cinemas.yml](../../scraper/config/cinemas.yml) into records when a full run syncs venues. A venue missing from configuration is disabled. The API uses enabled venues for listings, search, nearby results and status. [record_run](../../scraper/src/moviespk_scraper/services/health.py) updates health separately.

| Fields | How to interpret them |
|---|---|
| `_id`, `chain`, `name`, `city`, `address` | Stable venue slug, chain (up to 80 characters), displayed name (120), city slug and address (300). |
| `location` | GeoJSON object with type Point and numeric coordinates in longitude, latitude order. [toLatLng](../../api/src/lib/geo.ts) turns this into named fields. |
| `phone?`, `websiteUrl`, `bookingUrlTemplate?` | Optional phone (40), configured base URL and optional booking format. Sync removes absent optional values. |
| `enabled`, `seatsEnabled`, `facilities` | Two booleans and a list of facility names (60 characters each) initially empty. The count flag comes from the configured publication check. API visibility also depends on its environment. |
| `createdAt`, `updatedAt`, `lastScrapedAt?` | Dates of insertion, sync/update and most recent successful or partial full scrape with listed shows. |
| `health` | Object containing status (initially unknown), lastRunAt? and lastSuccessAt? dates. A full run listing zero shows can update status and lastRunAt without advancing success. |

```json
{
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
    "type": "Point",
    "coordinates": [
      74.35,
      31.52
    ]
  },
  "_id": "sample-hall",
  "enabled": true,
  "createdAt": "2026-12-28T12:00:00Z",
  "updatedAt": "2026-12-28T12:00:00Z"
}
```

### movies · stable identity and reusable details

[_upsert_movie](../../scraper/src/moviespk_scraper/pipeline/upsert.py) checks a matched TMDB number first, then the local key. It stores cinema details when necessary. Fresh TMDB details can supply a better title, genres, description, release date and duration. An existing match retains its details when fresh enrichment fails. API detail, listing, search and grouped show routes read this collection. The scraper also reads freshness and image fields on repeat visits.

| Fields | Meaning and defaults |
|---|---|
| `_id`, `localKey`, `slug`, `tmdbId?` | ObjectId, normalized local identifier (typically title and optional year), permanent page identifier and optional positive integer external ID. New slug collisions get numeric suffixes starting at 2. Non-Latin titles without ASCII slug content get a hash-based fallback. The local key, slug and creation time are insert-only. |
| `title`, `originalTitle?`, `year?`, `synopsis?` | Titles up to 200 characters, integer year 1900–2100 and description up to 2,000 per public contract. |
| `genres`, `languages`, `runtimeMin?`, `releaseDate?` | Lists of codes (possibly empty), integer minutes 30–300 and calendar date as YYYY-MM-DD text. The API can supplement languages from shows. |
| `rating`, `trailerUrl?` | Rating object defaults to empty when no certification is given. Optional certification text (20) and tmdbScore number 0–10. Trailer and score are allowed by the contract. The regular upsert builds rating from certification and does not populate trailer or score here. |
| `poster`, `backdrop?` | Poster starts null. An image object contains key and positive integer width and height. Optional backdrop.phone=true marks a phone copy. A null stored backdrop means checked with none found. The API omits that backdrop. [Image writes](../../scraper/src/moviespk_scraper/services/images.py) also propagate poster keys to showtimes. |
| `matchStatus`, `nowShowing` | matched, provisional or unmatched and a boolean set true on upsert. Use active future showtimes to answer whether it is playing. The inspected pipeline does not reset that flag as time passes. |
| `createdAt`, `updatedAt`, `lastShowingAt?`, `tmdbRefreshedAt?` | Dates. The latest observed start moves forward only through `$max`. Last metadata refresh supports a seven-day freshness check. |

```json
{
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
  "_id": "111111111111111111111111",
  "localKey": "sample-film",
  "createdAt": "2026-12-28T12:00:00Z",
  "updatedAt": "2026-12-28T12:00:00Z",
  "lastShowingAt": "2026-12-28T14:00:00.000Z"
}
```

### showtimes · the programme

[showtime_update](../../scraper/src/moviespk_scraper/pipeline/upsert.py) writes an observation per validated showing during a full run. The API uses these for lists, search eligibility, available dates and both grouped views.

| Fields | Meaning and defaults |
|---|---|
| `_id`, `cinemaId`, `movieId` | 40-character deterministic identifier, cinema slug and MongoDB movie ObjectId. |
| `startsAt`, `endsAt?`, `hall?`, `format`, `language`, `bookingUrl?` | UTC dates, normalized hall (60), projection and language codes, and link to the source. End is derived from runtime. Missing end, hall and link are removed during update. |
| `status`, `missCount`, `lastSeenAt`, `updatedAt`, `expireAt` | active on sight, missed-run integer reset to zero, observation and update dates, and a date seven days after start. The sample seed can omit updatedAt. |
| `cinema`, `movie` | Embedded name and city, plus film title, slug, posterKey (possibly null), genre list and optional integer runtimeMin. These snapshots reduce extra lookups. They can lag a change to the original, a cost of copying data called denormalization. |
| `seats` | Object with status and optional available (nonnegative integer), total (positive integer), asOf (date). [seats_field](../../scraper/src/moviespk_scraper/pipeline/seats.py) records approved nonnegative integer counts and timestamp. Positive means available. Zero stays unknown. Missing, disabled or invalid counts yield only unknown. The writer explicitly sets this field on refresh despite the older preservation comment in upsert.py. |

```json
{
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
  },
  "_id": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "missCount": 0,
  "lastSeenAt": "2026-12-28T12:00:00Z",
  "updatedAt": "2026-12-28T12:00:00Z",
  "expireAt": "2027-01-04T14:00:00Z"
}
```

[showtime_id](../../scraper/src/moviespk_scraper/pipeline/ids.py) joins venue ID, decimal TMDB ID or local movie key, UTC time to seconds ending Z, normalized hall (empty slot if absent), and format with vertical bars. SHA-1 provides a stable lookup value. A booking URL change updates the same record. A different language alone also shares the same identity. A changed time creates another ID. `relink_showtimes` copies to a new ID if needed and deletes the old row when a key changes. An upgrade of the same movie applies across cinemas. Reassignment away from a different unmatched or provisional movie is scoped to the current venue.

[reconcile](../../scraper/src/moviespk_scraper/pipeline/reconcile.py) increments misses among active unseen shows from now through the last published start in the accepted window. Two misses cancel a show. Reappearance resets it. A future date beyond the observed window does not earn a miss. Past rows can still exist while the API hides them.

### movie_aliases · remembered spelling decisions

[AliasTable.find](../../scraper/src/moviespk_scraper/pipeline/match.py) consults the manually maintained [aliases.yml](../../scraper/config/aliases.yml) and saved mappings before external search. A manual choice wins, with a venue-specific choice before a global one within the same priority. [review_aliases](../../scripts/review_aliases.py) reads unresolved cases and can update YAML. The API does not read this collection.

- `_id` is a normalized title or title plus a vertical bar and cinemaId. `movieKey` is a decimal TMDB number **as text**, or a local key. `source` is auto, pending or manual. `confidence?` is a number rounded to one decimal. `cinemaId?` scopes the choice. `createdAt` is an insert-only date.
- `_alias_ops` in upsert.py creates global auto or pending decisions as matches arise, skips manual decisions and prevents downgrading auto to pending. New manual configuration need not create a database row. No automatic time expiry is defined.

```json
{
  "_id": "sample film",
  "movieKey": "sample-film",
  "source": "manual",
  "createdAt": "2026-12-28T12:00:00Z"
}
```

### scrape_runs · the evidence behind status

[run_document and record_run](../../scraper/src/moviespk_scraper/services/health.py) append a new record for a venue's job, then update the venue. The status API reads seven newest per enabled cinema. Scraper checks use past counts, status streaks and image failures. The [canary](../../scraper/src/moviespk_scraper/cli.py) inserts its own record using cinemaId `canary`, outside the normal venue list.

- `_id` is an ObjectId. `job` accepts full, seats or canary in the schema. A schema choice alone does not schedule a job. `cinemaId` identifies the source. `startedAt` and `finishedAt` are dates (finish optional in the contract). `expireAt` is finish plus 30 days. `status` is ok, partial, failed, blocked or drift.
- `counts` contains the seven nonnegative integers shown below, each defaulting to zero. `errors` contains up to 20 items with type (60 characters), message (300) and optional url (2,048). `clean_message` reduces HTTP URLs inside messages to paths. The public summary exposes fewer errors and shorter messages. `githubRunId?` is digits as text.
- Optional canary fields include `storageBytes` (data plus indexes in the selected database) and `maintenance` with purgedMovies, purgedObjects, orphansDeleted, optional r2Bytes and r2Objects, all nonnegative integers.

```json
{
  "_id": "222222222222222222222222",
  "job": "full",
  "cinemaId": "sample-hall",
  "startedAt": "2026-12-28T12:00:00Z",
  "finishedAt": "2026-12-28T12:01:00Z",
  "expireAt": "2027-01-27T12:01:00Z",
  "status": "ok",
  "counts": {
    "movies": 1,
    "showtimes": 1,
    "upserted": 1,
    "invalid": 0,
    "cancelled": 0,
    "imagesUploaded": 0,
    "imagesFailed": 0
  },
  "errors": []
}
```

### _access_check · privilege probe only

[scripts/check_db_access.py](../../scripts/check_db_access.py) inserts a record such as `{"probe":"scraper"}` with an automatically assigned ObjectId and deletes it by ID. It lists collections with the API account and attempts a write with probe set to api, expecting rejection. An unexpected successful API insert can leave a record. There is no application reader, dedicated validator, extra index or expiry. Either missing connection variable skips that check. This script is **write-capable**.

## Initialization and indexes

[create_indexes.js](../../scripts/create_indexes.js) uses the scraper connection, then a generic MONGODB_URI fallback, then localhost. Database defaults to moviespk_dev. It creates missing collections, requests these 13 secondary indexes and lists the result. Every collection also has a unique _id. No versioned schema migration runner was identified. Repeating compatible index creation does not remove old indexes or repair conflicting definitions.

| Collection | Index names and purpose |
|---|---|
| cinemas | `location_2dsphere` enables spherical distance queries. `city_enabled` groups city then availability. |
| movies | `tmdbId_unique` applies only when that field exists. `localKey_unique` and `slug_unique` independently prevent identity collisions. `title_text` searches title and originalTitle. `lastShowingAt` supports age-based maintenance. |
| showtimes | `city_startsAt_status` indexes embedded cinema.city, start and status. `movieId_startsAt` and `cinemaId_startsAt` support date ranges. `expireAt_ttl` permits expiry at the stored date. |
| scrape_runs | `cinemaId_startedAt` groups by cinema then descending start for recent history. `expireAt_ttl` permits expiry at the stored date. |
| movie_aliases | No secondary index. The alias itself is the key. |

TTL means time to live. Here expireAfterSeconds is zero because each document already carries its deadline. Cleanup can run after that instant. The API independently filters by time. Index presence and actual query plans require inspection of the target database.

## Write consistency, cleanup and recovery

1. An insert adds a document. An update changes fields. An upsert updates a matching record or inserts one when absent. `bulk_upsert` submits multiple operations unordered, so some may succeed even if others fail. Stable IDs make repeated observations converge on the same documents, called idempotency. Timestamps can still advance. A thread lock protects movie lookup and creation inside one scraper process. There is no all-collections transaction here.
2. Reading can involve multiple stages called an aggregation pipeline. For example, [days.ts](../../api/src/routes/days.ts) selects future active shows at enabled cinemas, groups by Pakistan date, counts distinct movie and cinema IDs and sorts. Concurrent writes between separate queries may affect a result.
3. [Maintenance](../../scraper/src/moviespk_scraper/pipeline/maintenance.py) considers records whose lastShowingAt is older than 90 days and that carry a poster, backdrop key or refresh timestamp. It deletes variants first, postponing records with image keys if no bucket is configured. It clears poster and genres, removes synopsis, runtime, score, trailer, release date, original title, refresh time and backdrop, and keeps identity and aliases. [purge_cinema.py](../../scripts/purge_cinema.py) separately supports deleting shows or removing a venue with runs, shows and venue-specific auto/pending aliases. It leaves movies intact.
4. [seed_dev.py](../../scripts/seed_dev.py) replaces or inserts two venues, three movies and 28 synthetic shows starting tomorrow, with two after the following midnight. It checks the _dev suffix unless overridden. This writes data. The next full venue sync can disable synthetic cinemas absent from configuration.
5. The [export workflow](../../.github/workflows/export.yml) targets a weekly Actions artifact retained 60 days. [write_export](../../scraper/src/moviespk_scraper/services/export.py) sorts movies, movie_aliases and cinemas by ID, writes compressed Extended JSON preserving dates and IDs, and creates a version 1 manifest with counts and SHA-256 checksums. This excludes showtimes, run history and R2 file contents.
6. [restore_export.py](../../scripts/restore_export.py) validates the whole input before connecting. It rejects the exact production name unless forced. For each of the three collections it deletes all rows, inserts in order and checks counts. It attempts index setup unless skipped and can warn without failing if that step fails. **Destructive and non-transactional.** An interrupted restore can leave a partial database. An existing target can retain stale shows or runs. The [runbook](../runbook.md) describes recovery into a scratch database followed by a full collection run to rebuild showtimes.

For how these records become public JSON see [the endpoint catalog](07-api-endpoint-reference.md) and [shared contracts](20-shared-code-and-contracts.md).

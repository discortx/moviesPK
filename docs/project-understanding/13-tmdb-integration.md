# 13 · Giving a film one identity

The Movie Database (TMDB) is a catalog of films, descriptions and artwork. A cinema knows when it will play a film, but its title may be an abbreviation, a dubbed version or a re-release. The scraper tries to connect those listings to one catalog entry. The schedule, ticket link, hall and availability still come from the cinema.

**In the normal publishing path, the scraper calls TMDB.** Opening a movie page makes no new TMDB request. The web app uses the project's API, which reads MongoDB. The browser can fetch previously processed pictures independently. Existing listings can therefore survive a temporary TMDB outage. The footer and About page credit TMDB, including an English disclaimer even in Urdu. See [SiteFooter](../../web/src/components/SiteFooter.tsx), [logo](../../web/src/components/TmdbLogo.tsx) and [About](../../web/src/app/%5Blocale%5D/about/page.tsx).

Separately, [review_aliases.py](../../scripts/review_aliases.py) can use this same client for interactive candidate searches. It reads unresolved items from MongoDB and can append reviewed decisions to YAML. Without a key, the operator can still choose an ID or local mapping manually. A later full run consumes the file.

## Follow a synthetic discovery

1. A cinema lists *The Silver Kite* (2026) at 7 pm. [Normalization](../../scraper/src/moviespk_scraper/pipeline/normalize.py) makes a comparison key. [The runner](../../scraper/src/moviespk_scraper/runner.py) groups listings by this key. It can construct a minimal film from a show even when no movie card exists.
2. [Matcher.match](../../scraper/src/moviespk_scraper/pipeline/match.py) looks for a known title mapping, called an alias. With no hit, it asks TMDB for films with this title and, when available, year. It uses the returned results list without walking additional pages.
3. Suppose the best title score is 88. The same year adds 5. A runtime of 105 minutes against the cinema's 100 makes no deduction. The final 93 is accepted. If TMDB had said 125 minutes, the result would be 83 and require review.
4. [upsert_cinema](../../scraper/src/moviespk_scraper/pipeline/upsert.py) saves the accepted ID and selected details in `movies`, links the show and saves an automatic global mapping in `movie_aliases`. Next comes reconciliation, then [artwork](14-cloudflare-r2-storage.md). The movie API can return the stored film to [the detail page](../../web/src/app/%5Blocale%5D/movies/%5Bslug%5D/page.tsx) independently of the image upload.

## How evidence is weighed

| Decision | Implemented rule |
| --- | --- |
| Known name | [aliases.yml](../../scraper/config/aliases.yml) overlays database entries of the same scope. Manual mappings win across scopes. Within a priority prefer the cinema's own mapping over the global one. A numeric target identifies a TMDB film. A local target keeps the film unmatched. A numeric pending mapping keeps it provisional and skips search. |
| Similar name | `score_candidate` compares normalized candidate title and original title separately, keeping the higher RapidFuzz token set score. This compares sets of words, tolerating reordering and extra words. `fold_accents` decomposes characters, removes combining marks and maps selected letters for comparison only. No alternate-title endpoint. |
| Tie and timing | Add 5 for matching year, cap at 100. Python's `max` takes the first highest result. Only that candidate, if at least 70, gets a detail lookup. Subtract 10 for a known runtime difference **over** 15 minutes. No re-ranking follows. This score is a rule, not a probability. |
| 90 or higher | Matched, numeric identity and automatic alias. |
| 70 to below 90 | Provisional, pending alias pointing to the candidate. The movie itself uses local identity. The initial details may still populate fields because `_upsert_movie` checks whether details exist. A later pending alias hit has no fresh details and may write cinema fields. Pending does not automatically prompt another search. |
| Below 70 or no results | Unmatched, local identity. No automatic alias written. An absent key also leaves unaliased films local. |
| Search or candidate detail request fails | Handled `TmdbError` gives a provisional local result without a new alias. A previously matched document found without new details keeps its metadata and status. |

To investigate a wrong match compare the raw title, normalized key, cinema, runtime and year against the stored alias. The canary digest identifies recent titles needing review. An owner correction belongs in the YAML file, using exactly one of `tmdb_id` or `local_key` and optionally `cinema_id`. The file also demonstrates `series_art_id` and an explicitly approved local `poster_url`. A later writing run applies it. Check [relinking limits](17-data-lifecycle-and-business-rules.md) before assuming old shows moved. Manual YAML entries are read at runtime, not automatically mirrored as manual database rows.

## Requests and refresh

[cli.main](../../scraper/src/moviespk_scraper/cli.py) creates [TmdbClient](../../scraper/src/moviespk_scraper/services/tmdb.py) for online full runs with `TMDB_API_KEY`, including online dry runs. A v4 token uses a bearer header, a v3 key uses a query parameter. Separate image requests omit these credentials. Logs in `_send` identify the path. Avoid sharing raw HTTP traces.

| GET under `https://api.themoviedb.org/3` | Use |
| --- | --- |
| `/search/movie` | `language=en-US`, `region=PK`, `include_adult=false`, `query` and optional `year`. Keeps candidates with integer ID and nonempty title. Invalid dates become unknown. |
| `/movie/{id}` | Checks returned ID. Takes title, original title, overview, runtime, named genres, release date and transient artwork paths. |
| `/tv/{id}` | Only for configured series art when the movie lacks a poster or backdrop. Fills missing art only. A handled failure leaves movie details usable. |
| `/configuration` | Reads the secure image base. Falls back to `https://image.tmdb.org/t/p/`. The client supports a supplied cache younger than seven days. The image step uses in-memory reuse without a persistent configuration cache. |

One shared limiter spaces starts by at least 200 milliseconds per process, including artwork. The HTTP timeout setting is 10 seconds. JSON calls retry transport errors, 429 and 5xx up to three attempts total. They respect a parsed Retry-After up to 60 seconds or wait exponentially with up to half a second of randomness. Invalid JSON and other non-200 statuses become errors. Image streams have separate handling.

Search results are locked and cached by title key for the run. Different years with the same comparison key can share a result. Failed searches are **not** cached, so another cinema may retry even in this run. A matched alias skips search. Writing runs load `tmdbRefreshedAt` by TMDB ID and request details when missing or at least seven days old, as the film is encountered. `_refresh` remembers even failed refreshes within this run. The image step can separately fetch missing paths. No sweep refreshes every old movie on a fixed weekday.

## What survives in MongoDB

`_tmdb_fields` strips markup and limits text. Title and synopsis can fall back to cinema text. It maps genres into the shared vocabulary, accepts runtime from 30 through 300 minutes, stores release date as ISO text and derives the year with a listing fallback. It also writes original title when available and stamps the refresh time. Languages and certification come from listings. Missing optional fields may survive an update because only supplied values are set.

This path does not fetch TMDB ratings, videos, trailers, translated overviews or Urdu metadata. A schema field or a purge rule mentioning them does not establish a writer. Artwork paths are temporary. Stored image references point to the project's own files. [Maintenance](14-cloudflare-r2-storage.md) removes selected fields after a film ages out. See also [scraper execution](11-scraper-architecture.md).

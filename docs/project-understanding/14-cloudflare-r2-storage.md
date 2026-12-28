# 14 · From artwork to stored objects

Cloudflare provides the storage and delivery services used here. R2 is object storage. Think of a **bucket** as a named container, an **object** as one file plus information about it, and its **key** as the exact name needed to retrieve it. MongoDB can answer questions about the movie and showtimes using small records. R2 holds the actual compressed bytes in multiple sizes so an image request can be served separately and cached for a long time.

## Who can do what

| Participant | Access path |
| --- | --- |
| Full scraper | [cli._image_step](../../scraper/src/moviespk_scraper/cli.py) requires a writing database connection, TMDB client and all four R2 settings. Even approved local posters use that client. Missing settings skip processing. |
| Storage client | [R2Settings and make_client](../../scraper/src/moviespk_scraper/services/r2.py) use `R2_ACCOUNT_ID` for the provider endpoint, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` for signed requests, `R2_BUCKET` for the destination. Boto3 speaks the S3 storage protocol with region auto, standard retry configuration (`max_attempts=3`), 10-second connect and 30-second read timeouts. |
| Canary | `R2Bucket` can enumerate and delete objects. A dry canary can read live storage. Credentials should be restricted to the intended bucket. Actual permissions and environment isolation cannot be verified locally. |
| Delivery | [Worker configuration](../../images-worker/wrangler.jsonc) connects `IMAGES` to `moviespk-prod` by default and `moviespk-dev` in dev. The reader uses that binding instead of scraper keys. Neither the public API nor the browser needs a storage secret. The writer's bucket name is independently configured. |

## Walk one poster through the system

1. [runner._run_images](../../scraper/src/moviespk_scraper/runner.py) considers matched films after the database write and reconciliation. A missing poster, fresh details or `--rebuild-images` triggers work. An unmatched local alias with an approved URL qualifies when missing or rebuilding. Posters and backdrops have separate per-movie run guards, including after a failed attempt.
2. [TmdbClient](../../scraper/src/moviespk_scraper/services/tmdb.py) combines its image base with `w780` and a single-file path. The separate external poster path uses the configured URL and scraper user agent. The streaming client follows redirects, requires HTTP 200 and a JPEG, PNG or WebP content type, and rejects over 5 MiB both by declared length and counted bytes.
3. [ImageStep and _process](../../scraper/src/moviespk_scraper/services/images.py) use Pillow. Images above 20 million pixels are rejected. Decode, convert to RGB, resize with Lanczos while preserving shape, and encode as WebP without passing through original metadata. A small source remains small even when named for a larger width.
4. Use the first eight hexadecimal characters of the SHA-256 digest of the largest **encoded** variant as a content fingerprint. For example, `movies/0123456789abcdef01234567/poster-a1b2c3d4` is a synthetic stem. Adding `-w342.webp` makes one complete object key. Different main bytes usually produce a different URL. Changing only a small variant need not change the stem.
5. Equal current stem normally skips R2. Otherwise `R2Store.ensure` rejects over 1 MiB per variant, checks existence with HEAD, then uploads missing objects with PUT as `image/webp` and `public, max-age=31536000, immutable`. Rebuild bypasses the equal-stem shortcut but still keeps existing objects. It can fill holes without replacing a corrupt object under the same name.
6. Once every variant exists, `_store_key` writes `movies.poster` with stem, actual width and height, then copies the stem to `showtimes.movie.posterKey` for this movie. The API sends references. [Web image helpers](../../web/src/lib/images.ts) validate the key and append a size under `NEXT_PUBLIC_IMAGE_BASE`, normally ending in `/img`. A missing base, invalid key or `NEXT_PUBLIC_IMAGES_ENABLED=false` suppresses the URL. See [delivery and cache behavior](15-workers-and-image-delivery.md).

| Property | Poster | Wide backdrop |
| --- | --- | --- |
| Source | TMDB w780 or approved local art | TMDB original with w1280 fallback on download error for an eligible path |
| Width labels | 185, 342, 780 | 640, 780, 1280, 1920 |
| Quality | 80 | 80 except 65 for w640 |
| Hash input | w780 bytes | w1920 bytes |
| Record | `poster`, also copied to shows as a key | `backdrop` only on movie, `phone: true` after all variants exist |
| Missing art | No replacement on a missing path | No field means unchecked. Null means checked without art, replacing any old backdrop. |

Backdrops are checked on first encounter, refresh, rebuild, missing phone copy or when missing with a configured series fallback. The web offers the phone copy up to 639 CSS pixels when marked present. It offers the largest variant only above 1280 stored pixels. [Shared image constants](../../shared/constants/images.json) describe accepted stems and widths.

## Failure and cost boundaries

The shared store reserves up to 200 PUT attempts per run under a lock. Failed PUTs consume reservations too. The first attempt beyond the limit triggers a cap alert when configured. Existing objects can still pass HEAD. A film with all seven variants missing can use seven reservations.

Handled download, decode and R2 errors log failures and normally leave previous references intact. Partial uploads can leave unreferenced bytes and the failed step returns zero uploads even if earlier variants succeeded. `report_image_failures` checks two successive runs per selected cinema for positive failure counts. Unexpected database or transport exceptions outside the handled classes can still reach the cinema error handler. No database transaction spans R2. A missing object behind an unchanged valid key can persist until explicitly rechecked. Check the browser fallback, Worker result, stem, expected variant and environment before considering rebuild.

## What is removed and when

[run_maintenance](../../scraper/src/moviespk_scraper/pipeline/maintenance.py) runs within the canary with a database. Despite comments calling this daily, the [canary workflow](../../.github/workflows/scrape-canary.yml) has a four-hour cron expression. There is no once-per-day guard here. Multiple invocations on UTC day one can repeat the orphan scan. Each pass performs three distinct checks in order.

1. **Age purge.** Find movies with `lastShowingAt` strictly older than 90 days and at least one of non-null poster, existing backdrop key or existing `tmdbRefreshedAt`. This query can also select a local poster. Without a bucket, postpone movies that have stems. Otherwise delete expected objects first, set poster to null and genres to an empty list, update `updatedAt` and unset synopsis, runtime, TMDB score, trailer URL, release date, original title, refresh timestamp and backdrop. Title, year, slug, identity and aliases remain. A movie without the qualifying timestamp is outside this filter. Counts reflect calculated keys, not confirmed prior existence.
2. **Orphans.** On UTC day one, list `movies/` and compare stems against all movie poster and backdrop references. Delete unreferenced objects older than seven days by modification time. This includes old versions after an image change. The algorithm also tests nonstandard names under that prefix as whole keys. A wrong database and bucket pairing could therefore delete valid art. Dry runs only count candidates.
3. **Usage.** Paginate the entire bucket with ListObjectsV2, about 1,000 keys per page. Sum sizes and object counts after cleanup. Canary maintenance records include `r2Bytes`, `r2Objects` and purge and orphan counts. Above 1 GiB the configured alert is observational with no periodic repeat. At or below the threshold the storage alert resolves. There is no upload shutdown tied to this usage check.

Storage deletion does not invalidate an already cached response. This investigation established the code paths only. No live bucket, bill, quota or cleanup run was inspected. See [TMDB](13-tmdb-integration.md) and [data retention](17-data-lifecycle-and-business-rules.md).

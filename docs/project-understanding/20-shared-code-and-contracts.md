# 20 · How Python, the API and the website agree

A contract is an agreement about what a value means and what it looks like. Consider a cinema with no phone number. The writer omits the field. A reader can check whether it exists. A blank string or explicit null fails the cinema contract. This lets several independently built programs make the same decision.

The [shared directory](../../shared) contains definitions and examples. The executable logic lives in each package. A **schema** lists allowed names, types, ranges and required fields. A **fixture** is a saved example that lets different implementations check the same case.

## Who enforces which part?

```mermaid
flowchart TD
  J[JSON schemas] --> P[Python contract tests]
  F[Shared valid and invalid examples] --> P
  F --> T[TypeScript contract tests]
  C[Constant lists] --> T
  C --> P
  M[Pydantic models] --> P
  Z[Zod schemas] --> T
  S[Scraper writers] --> D[(MongoDB)]
  D --> A[API serializers]
  A --> W[Web response types and UI]
```

The upper checks compare examples against models. At runtime the scraper builds database documents, the API projects selected fields, and the website uses its own types. Passing a fixture suite would show agreement for those cases. It would not prove every live record valid.

- [Python contract models](../../scraper/src/moviespk_scraper/models/contract.py) use Pydantic to reject unknown fields and generally enforce strict types. Python code can use names such as `now_showing` corresponding to JSON `nowShowing`. `ContractModel` checks nulls and UTC handling has dedicated validators. [run_document](../../scraper/src/moviespk_scraper/services/health.py) explicitly validates run data before adding the internal expiry date.
- [TypeScript contract models](../../api/src/schemas/contract.ts) use Zod strict objects. [Response schemas](../../api/src/schemas/responses.ts) add route-specific containers for nearby results, venue details, venue schedules, movie details, search and status. [Endpoint tests](../../api/test/p3-endpoints.test.ts) exercise them. [Query middleware](../../api/src/middleware/validate.ts) performs runtime input validation. There is no equivalent blanket response check in [app.ts](../../api/src/app.ts).
- [The web interfaces](../../web/src/lib/types.ts) mirror the response shapes. Despite a comment in responses.ts, these are separate definitions. For example `MovieListItem` adds formats, cinemaIds and optional nextStartsAt to Movie. [getJson](../../web/src/lib/api.ts) casts the parsed result. A missing required field could reach the display layer. `fetchCities` additionally checks the broad types of its result.
- [Scraper upserts](../../scraper/src/moviespk_scraper/pipeline/upsert.py) add internal state such as missCount. [API serializers](../../api/src/lib/serialize.ts) select the public fields. A raw showtime document would fail the public schema. [Database dictionary](09-database-and-data-model.md) describes why.

## The ten schema files

| Definition | Agreement illustrated by actual cases |
|---|---|
| [common](../../shared/schemas/common.json) | Reusable rules referenced by the others. Timestamps use UTC Z with optional 1–6 fractional digits. Dates are YYYY-MM-DD. URLs start with HTTP or HTTPS and allow up to 2,048 characters. Slugs have lowercase ASCII letters, digits and internal single hyphens, maximum 80 characters. |
| [Cinema](../../shared/schemas/Cinema.json) | Storage shape with _id, enabled, dates and a GeoJSON point. Swapped coordinates, unknown fields and missing location fail. |
| [CinemaResponse](../../shared/schemas/CinemaResponse.json) | Public id, named latitude and longitude and optional nonnegative distanceKm. A raw GeoJSON point fails. |
| [City](../../shared/schemas/City.json) | A slug, name, center object and an allowed defaultRadiusKm. A raw coordinate array fails. |
| [Movie](../../shared/schemas/Movie.json) | A film needs a poster field, which may be null. A backdrop is optional but cannot be null in the response. The phone marker can only be true when present. Year must be an integer. |
| [Showtime](../../shared/schemas/Showtime.json) | Requires a 40-character hexadecimal ID, movie and cinema references, UTC start, format, language, seats, status and embedded summaries. An omitted hall is valid. An empty hall fails. Embedded posterKey must exist and can be null. |
| [SeatStatus](../../shared/schemas/SeatStatus.json) | Status required. Counts must be integers, available at least zero and total at least one. A string count fails. |
| [ScrapeRun](../../shared/schemas/ScrapeRun.json) | Job, cinema, start, result, counts and bounded errors. Missing image counts fail. Optional canary storage and maintenance fields are defined. |
| [Envelope](../../shared/schemas/Envelope.json) | Success wrapper requires data (even null is legal here) and meta.generatedAt. The actual route narrows the data type. |
| [Error](../../shared/schemas/Error.json) | Error wrapper requires a lowercase code starting with a letter and a message of 1–500 characters. Optional details can carry validation problems. |

## Constants and intentional copies

[Constant files](../../shared/constants) give permitted spellings. The [Python vocabulary](../../scraper/src/moviespk_scraper/models/vocab.py) and [API vocabulary](../../api/src/schemas/vocab.ts) mirror the lists by hand. The following groups account for all 15 JSON files.

| Files, with .json omitted | What they control |
|---|---|
| formats, languages, genres | 2D, 3D, IMAX, 4DX and OTHER. Language codes ur, en, pa, hi, ps, sd and other. Nineteen genre choices including science-fiction and other. Unknown format uses uppercase OTHER, unlike genre and language. |
| alias-sources, match-statuses | auto, manual and pending describe the choice's origin. matched, provisional and unmatched describe the movie's certainty. |
| jobs, run-statuses, health-statuses | full, seats and canary are legal job labels. Runs can be ok, partial, failed, blocked or drift. Venue health additionally accepts unknown. |
| seat-statuses, showtime-statuses | available, filling, sold_out and unknown describe inventory. active and cancelled describe whether a show is listed. Unknown inventory does not cancel it. |
| bounds, radius-km, reserved-paths, cities | A Pakistan bounding rectangle, radius choices 5, 10, 25 and 50 km, protected web path names and the generated directory of eleven cities. |
| images | A stem consists of movies/, the 24-character hexadecimal ID, then poster- or backdrop- and eight hexadecimal characters in the next segment. Poster widths are 185, 342 and 780. Backdrop widths are 640, 780, 1280 and 1920. [Web image helpers](../../web/src/lib/images.ts) add the requested variant. Existing objects may lack newer sizes. |

For a city, [cities.yml](../../scraper/config/cities.yml) is the source. [build_cities](../../scripts/gen_constants.py) checks unique legal slugs, reserved names, known keys, nonblank names, longitude-first center, numeric bounds and radius. It maps `default_radius_km` to `defaultRadiusKm` and outputs named coordinates in [cities.json](../../shared/constants/cities.json). Its `--check` mode compares rendered text against the saved file. The [API copy](../../api/src/lib/cities.ts) and [web copy](../../web/src/lib/cities.ts) still require hand edits. This lets route validation and the picker work without a database. [API city tests](../../api/test/cities.test.ts) and [web city tests](../../web/test/city.test.tsx) check agreement. The comment in web/src/lib/cities.ts still points to an older test name. [Language tests](../../web/test/messages.test.ts) also check Urdu names and genre coverage.

## What happens when a rule changes?

1. [Python contract tests](../../scraper/tests/contract/test_contract.py) build a local registry so references between JSON schemas resolve from files. They check each of [20 valid cases](../../shared/fixtures/contract/valid) against Draft 2020-12 and the corresponding Python model. They require both validators to reject [41 invalid cases](../../shared/fixtures/contract/invalid).
2. [TypeScript tests](../../api/test/contract.test.ts) enumerate the same files, expect matching Zod outcomes and compare schema names. Both suites compare vocabulary lists and image constants. City generation and testing have their own checks. Bounds are excluded from the generic list comparison.
3. Example change for investigation only. If poster became optional in just one validator, [missing-poster-field](../../shared/fixtures/contract/invalid/Movie/missing-poster-field.json) would start passing there, causing that negative test to fail. The [scraper](../../.github/workflows/ci-scraper.yml) and [API](../../.github/workflows/ci-api.yml) workflows contain the test commands.
4. A change without a distinguishing fixture can escape detection. A schema edit does not regenerate the models, migrate stored documents, refresh old browser responses or deploy the services. Review existing stored and public shapes, both validation libraries, serializers, web types, image path handling where relevant, and examples for both allowed and rejected cases.

These checks were inspected in source. They were not executed. For route-specific behavior see [the endpoint reference](07-api-endpoint-reference.md).

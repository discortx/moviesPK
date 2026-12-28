# Where to look first

Choose a question, then follow the linked implementation. The [file register](file-reference/README.md) shows imports and related checks. The [settings register](19-configuration-and-environment-variables.md) explains runtime choices.

Question | Open | Look for
---|---|---
What does the homepage load? | [`web/src/components/CityView.tsx`](../../web/src/components/CityView.tsx) | Server data for the movie rows and featured area
Where is the movie list read? | [`api/src/routes/movies.ts`](../../api/src/routes/movies.ts) | Movie selection and dated showtimes
How do cinema schedules reach a page? | [`api/src/routes/cinemas.ts`](../../api/src/routes/cinemas.ts) | Branch and programme handlers
Where is the browser request built? | [`web/src/lib/api.ts`](../../web/src/lib/api.ts) | browserGet, serverGet and fallback helper
Where is /api forwarded? | [`web/next.config.ts`](../../web/next.config.ts) | API_ORIGIN rewrite and content policy
Where are pages defined? | [`web/src/app/[locale]`](../../web/src/app/%5Blocale%5D) | Shared English and Urdu page tree
Who selects the language? | [`web/src/lib/locale.ts`](../../web/src/lib/locale.ts) | Paths, cookie name, direction and release switch
Where is the public seat switch? | [`web/src/lib/site.ts`](../../web/src/lib/site.ts) | SEATS_ENABLED
Where is location kept? | [`web/src/features/location/storage.ts`](../../web/src/features/location/storage.ts) | Saved point and city
What computes distances? | [`web/src/features/location/distance.ts`](../../web/src/features/location/distance.ts) | Local distance calculation
What matches search text? | [`web/src/features/search/match.ts`](../../web/src/features/search/match.ts) | Browser search rules
Where do filters live? | [`web/src/features/movies/filters.ts`](../../web/src/features/movies/filters.ts) | Selection and sorting
What sets API routes? | [`api/src/app.ts`](../../api/src/app.ts) | Router order and middleware
Where are limits and caching set? | [`api/src/policies.ts`](../../api/src/policies.ts) | Validation, caps and reuse by endpoint
Where does the API connect? | [`api/src/db.ts`](../../api/src/db.ts) | Read client and ping
Where does Python connect? | [`scraper/src/moviespk_scraper/db/client.py`](../../scraper/src/moviespk_scraper/db/client.py) | Writer settings and connection
Where are indexes created? | [`scripts/create_indexes.js`](../../scripts/create_indexes.js) | Index declarations and creation
Where are cinema sites listed? | [`scraper/config/cinemas.yml`](../../scraper/config/cinemas.yml) | Branch IDs, adapter, evidence and enablement
Where are cities maintained? | [`scraper/config/cities.yml`](../../scraper/config/cities.yml) | Source for generated city JSON
Which readers exist? | [`scraper/src/moviespk_scraper/adapters/registry.py`](../../scraper/src/moviespk_scraper/adapters/registry.py) | Adapter IDs and lazy factories
Which script starts collection? | [`scraper/src/moviespk_scraper/cli.py`](../../scraper/src/moviespk_scraper/cli.py) | Argument checks and service setup
What orders the work? | [`scraper/src/moviespk_scraper/runner.py`](../../scraper/src/moviespk_scraper/runner.py) | Processing and branch outcomes
Where are film names matched? | [`scraper/src/moviespk_scraper/pipeline/match.py`](../../scraper/src/moviespk_scraper/pipeline/match.py) | Candidate decisions
How do I review an override? | [`scraper/config/aliases.yml`](../../scraper/config/aliases.yml) | Human title and art decisions
Who talks to TMDB? | [`scraper/src/moviespk_scraper/services/tmdb.py`](../../scraper/src/moviespk_scraper/services/tmdb.py) | Metadata and image requests
Who processes images? | [`scraper/src/moviespk_scraper/services/images.py`](../../scraper/src/moviespk_scraper/services/images.py) | Variant generation
Where are image writes limited? | [`scraper/src/moviespk_scraper/services/r2.py`](../../scraper/src/moviespk_scraper/services/r2.py) | Storage client and upload guards
How is a poster URL made? | [`web/src/lib/images.ts`](../../web/src/lib/images.ts) | Base plus reference and width
Who delivers the bytes? | [`images-worker/src/index.ts`](../../images-worker/src/index.ts) | Worker request validation and R2 lookup
How do dates convert? | [`scraper/src/moviespk_scraper/core/clock.py`](../../scraper/src/moviespk_scraper/core/clock.py) | Collector clock
What controls display time? | [`web/src/lib/time.ts`](../../web/src/lib/time.ts) | Pakistan display labels
How does the API group dates? | [`api/src/lib/dates.ts`](../../api/src/lib/dates.ts) | Date validation and windows
Where are missing shows handled? | [`scraper/src/moviespk_scraper/pipeline/reconcile.py`](../../scraper/src/moviespk_scraper/pipeline/reconcile.py) | Guards and comparison
Who cleans old art? | [`scraper/src/moviespk_scraper/pipeline/maintenance.py`](../../scraper/src/moviespk_scraper/pipeline/maintenance.py) | Retention and orphan checks
Who raises issues? | [`scraper/src/moviespk_scraper/services/alerts.py`](../../scraper/src/moviespk_scraper/services/alerts.py) | Issue state and digest operations
Where are job schedules? | [`.github/workflows`](../../.github/workflows) | Native triggers and deployment definitions
What is the second clock? | [`cron-worker/src/index.ts`](../../cron-worker/src/index.ts) | dueWorkflows and tick
Where are setup names? | [`.env.example`](../../.env.example) | Local subset, see chapter 19 for more
Where are hosting decisions? | [`docs/infrastructure.md`](../../docs/infrastructure.md) | Dated owner record
Where are tests? | [`docs/project-understanding/24-testing-and-quality-assurance.md`](../../docs/project-understanding/24-testing-and-quality-assurance.md) | Commands, paths and external effects
Which file should I open for a failure? | [`docs/project-understanding/28-troubleshooting-guide.md`](../../docs/project-understanding/28-troubleshooting-guide.md) | Symptoms, evidence and remedies

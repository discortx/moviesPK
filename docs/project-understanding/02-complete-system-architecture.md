# How the parts communicate

The main separation is between collecting information and answering visitors. These views follow the [CLI](../../scraper/src/moviespk_scraper/cli.py), [Express app](../../api/src/app.ts), [web client](../../web/src/lib/api.ts) and [workflow definitions](../../.github/workflows). They omit individual retries and validation branches.

## Entire system

```mermaid
flowchart LR
  Sources[Cinema sites] --> Python
  TMDB --> Python
  YAML --> Python
  Actions --> Python
  Python --> MongoDB
  Python --> R2
  Python --> Issues
  MongoDB --> Express
  Express --> Next
  Next --> Browser
  R2 --> Images
  Images --> Browser
  Clock --> Actions
```

Arrows show data or triggers. The collector writes schedules and art separately. The public application can read yesterday’s saved information even when a source is unreachable, subject to date filters and retention.

## Frontend reads

```mermaid
sequenceDiagram
  Browser->>Next: Page
  Next->>API: serverGet on miss
  API->>Mongo: Query when required
  Mongo-->>API: Documents
  API-->>Next: JSON envelope
  Next-->>Browser: Initial page
  Browser->>Next: browserGet for another day
  Next->>API: Rewrite /api/v1 path
  API-->>Next: Filtered result
  Next-->>Browser: JSON
```

The server can prepare a page before the browser takes over. A subsequent interaction can fetch just data. See [the actual request paths](08-api-request-lifecycle.md) for hits and exceptions.

## Scraper and database

```mermaid
flowchart TD
  Config --> Sync[Sync cinemas on writing full job]
  Sync --> Adapter
  Adapter --> Normalize --> Validate --> Match
  Match --> Upserts
  Upserts --> MongoDB
  Guards --> Reconcile
  Reconcile --> MongoDB
  Health --> MongoDB
```

The collector owns writes. A valid new row and the absence of an old row are different kinds of evidence. Guards control when absence is trusted. See [lifecycle](17-data-lifecycle-and-business-rules.md).

## Movie identity

```mermaid
flowchart LR
  Title --> Matcher
  Aliases --> Matcher
  Matcher -->|if needed| TMDB
  TMDB --> Candidates
  Candidates --> Decision
  Matcher -->|known| Decision
  Decision --> Movies
  Decision --> Review
```

Cinema titles identify what is playing. A match supplies metadata or a candidate for review. A web visit does not initiate this search. See [matching](13-tmdb-integration.md).

## Image delivery

```mermaid
sequenceDiagram
  Collector->>R2: Upload sized WebP
  Collector->>Mongo: Store image reference
  Browser->>Edge: Request sized URL
  alt Cached
    Edge-->>Browser: Reuse response
  else Miss
    Edge->>Worker: Validate URL
    Worker->>R2: Read key
    R2-->>Worker: Object or missing
    Worker-->>Edge: Response and cache headers
    Edge-->>Browser: Image or error
  end
```

The key connects two independent systems. A record can exist while its object is missing. This is the successful publication path, with delivery failures detailed in [Workers](15-workers-and-image-delivery.md).

## Scheduled automation

```mermaid
flowchart LR
  CF[Cloudflare trigger] --> Dispatcher --> GitHub
  Native[GitHub clock] --> GitHub
  Manual --> GitHub
  GitHub --> Full
  GitHub --> Canary
  GitHub --> Health
  GitHub --> Export
  GitHub --> Keepalive
```

Two schedulers can request the same work. A queue controls overlap. The [calendar](16-cron-jobs-and-scheduled-automation.md) separates dispatch times from job outcomes.

## Local development

```mermaid
flowchart LR
  Browser --> Web3000 --> API4000 --> Mongo27017
  Seed --> Mongo27017
  Fixture --> Replay
  TestBrowser --> TestWeb3100 --> Mock3200
```

Local setup can run with samples. Replay tests and a browser mock give two other ways to exercise behavior without using live schedules.

## Production design

```mermaid
flowchart LR
  Visitor --> Domain[cinema.wadi.pk]
  Domain --> Web[Vercel web]
  Web --> API[Vercel API]
  API --> Atlas
  Visitor --> Worker[workers.dev]
  Worker --> Bucket[Production R2]
  Jobs --> Atlas
  Jobs --> Bucket
```

The site domain and image host have different owners in the delivery path. This represents the recorded design. Live routing and grants were outside this review.

## Deployment paths

```mermaid
flowchart TD
  Branch --> PR
  PR --> Checks
  PR --> Preview
  PR --> Merge
  Merge --> Vercel
  Merge -->|images paths| DevWorker
  DevWorker --> Smoke --> Approval
  Merge -->|cron paths| Approval
  Approval --> Deployment[Relevant production Worker]
```

Git integration for Vercel is documented externally to workflow YAML. The Worker gates are visible in the repository. An approval node represents separate runs that use the same environment name. See [deployment](21-deployment-and-infrastructure.md).

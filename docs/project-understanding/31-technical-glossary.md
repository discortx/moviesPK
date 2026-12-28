# Glossary for the owner

Terms are grouped by where you encounter them. Use [quick reference](33-quick-reference.md) for the code implementing each idea.

## Pages and requests

Term | Meaning here
---|---
Frontend|The pages and controls a visitor uses, built in web.
Backend|Code behind the pages, especially the read service in api.
Component|Reusable part of a page, such as one movie card.
Hook|Function through which React shares behavior, such as tracking the PKT date.
State|Information remembered between interactions, like the selected city.
Route|Mapping from an address to a page or handler.
API|Application programming interface, the agreement for asking the service for data.
REST|A resource-oriented way to use HTTP. Here movie and cinema addresses identify what to read.
Endpoint|One method and address pattern such as GET /api/v1/cities.
HTTP|Web message protocol used to ask for a page or data.
HTTPS|HTTP over an encrypted connection that authenticates the host.
Request|An incoming question including method, path, headers and optional parameters.
Response|The returned status, headers and optional body.
Query string|Part after a question mark carrying filters such as city.
Middleware|A step shared by requests, such as validation before the handler.
Header|Message metadata such as the cache duration.
JSON|Text representation of objects and lists returned by the API.
Envelope|Outer JSON wrapper carrying data and metadata or an error.
SSR|Server-side rendering, building visible HTML on the server for a request.
Static generation|Preparing page HTML ahead of a visit.
ISR|Incremental static regeneration, allowing a saved page to be rebuilt after its freshness interval.
Hydration|React connecting browser behavior to page content already rendered.
SEO|Search engine optimization, including useful titles and crawlable links.
Canonical URL|Preferred address advertised to search engines for a page.
Sitemap|Machine-readable directory of public addresses for crawlers.
Internationalization|Separating text and layout choices so the same pages support multiple languages.
Locale|Language and regional conventions used by a page.
RTL|Right-to-left reading direction used for Urdu.
Cookie|Small browser value sent with matching requests, such as the language preference.
Local storage|Browser-side memory that can retain a saved location on the same device.
CORS|Browser rules for reading responses across origins. Express names allowed callers.
CSP|Content Security Policy, directions to the browser about allowed resource sources.
Origin|The combination of protocol, host and port, used to decide whether a request crosses sites.
Rewrite|Internal forwarding that keeps the browser's visible API address on the site.

## Data and collection

Term | Meaning here
---|---
Database|Persistent store of related information such as screenings and films.
Cluster|Database servers managed as one deployment, capable of hosting multiple databases.
Atlas|Hosted MongoDB service described in the infrastructure records.
Collection|Named set of documents, such as movies.
Document|A single MongoDB record containing fields.
Field|One named value in a record, such as a title.
ObjectId|MongoDB identifier commonly printed as 24 hexadecimal characters. Some records use custom IDs instead.
Index|Additional lookup structure that helps Mongo locate records without examining everything.
Geospatial index|An index that understands positions on Earth, used for nearby cinemas.
GeoJSON|Map data representation. The stored Point lists longitude first.
Aggregation|Series of database operations to filter, join, group or reshape results.
Projection|Selecting the fields returned from a document.
TTL|Time to live. An index can remove aged records in the background. A cache TTL controls reuse.
Upsert|Update the matching record or create it when absent.
Bulk write|Send multiple database changes together to reduce round trips.
Idempotency|Repeating an operation has the same intended effect, such as keeping one show for a stable ID.
Normalization|Making varied inputs comparable, for example cleaning title spacing.
Denormalization|Copying useful fields into another record for faster reads, such as a poster key on a show.
Slug|Address-friendly identifier such as lahore.
Hash|A compact value derived from input. Changed artwork can get a different name.
Schema|Rules describing valid fields and values.
Contract|Agreement between writers and readers about shape and meaning.
YAML|Indented text used for human-edited cinema settings and automation.
Scraper|Program that reads published schedules and produces records.
Adapter|A reader for one source family, such as Vista.
Parser|Code that interprets a response and extracts specific information.
Selector|Pattern locating elements in a web document.
Robots file|Site instructions for automated readers, checked before collecting listings.
Alias|An alternate title mapped to a movie identity.
Enrichment|Adding film facts from TMDB to the cinema's basic title.
Reconciliation|Comparing a new observation with stored shows and deciding what may be missing.
UTC|Shared reference time used for storage and cron expressions.
PKT|Pakistan Standard Time, five hours ahead of UTC. Determines the showing day.

## Operations and delivery

Term | Meaning here
---|---
Monorepo|One version history for several cooperating projects.
Dependency|External package needed to build, test or run a component.
Lockfile|Recorded package versions for reproducible installs.
Environment variable|Named setting supplied to a process, such as the database name.
Secret|Sensitive value kept outside public source and browser output.
Token|Credential granting a program certain actions, such as dispatching workflows.
DNS|Domain Name System, which helps route the public site name to its host.
Serverless|Provider-managed execution on demand, as designed for the Express service.
Worker|Event-driven program. Here it can serve an image, start jobs or draw graphics in a browser thread.
Cron|Compact calendar expression specifying times for work.
Scheduler|Clock service deciding when a job should start.
Workflow|YAML description of events and jobs in GitHub Actions.
Runner|Machine assigned to execute job steps.
CI/CD|Continuous integration and delivery. Checks and release steps run as code changes.
Deployment|A build published to an environment.
Preview|Candidate hosted deployment for review before production.
Production|Environment intended to serve real visitors.
Artifact|Saved job output, such as a compressed export.
Fixture|Known test input such as saved cinema HTML.
Mock|A substitute that answers like another component under test.
Rate limit|Maximum allowed work per time period, such as TMDB request pacing.
Timeout|How long an operation waits before reporting failure.
Retry|Another attempt after a potentially temporary failure.
Circuit breaker|Mechanism that stops repeated calls to an unhealthy host for a period.
Canary|Targeted checks for changes or failure before they affect more listings.
Object storage|File-like storage that retrieves bytes by a key, used here for images.
Bucket|Named group of objects in R2.
Object key|Full name of an object within a bucket, including image width and extension.
Binding|Named resource connection given to a Worker, such as IMAGES.
Cache|Reusable copy of a previous result.
CDN|Content delivery network that can serve cached replies near visitors.
Edge|Provider location near a visitor where requests can be handled.
Cache hit|A usable saved response was found.
Cache miss|A request must go farther to obtain a response.
Cache invalidation|Making a saved response obsolete, for example by publishing a new image URL.
ETag|Identifier for a response version, allowing a client to check whether it changed.
WebP|Compressed image format served by the poster Worker.
WebGL|Browser graphics interface used to render the projector.
Rollback|Returning one deployment to a previous revision. Database writes remain separate.

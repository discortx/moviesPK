# Three kinds of Worker

A Worker runs a small program in response to an event. Two here run on Cloudflare. A third runs on the visitor's device. Only the image service receives ordinary web requests.

## From a movie record to bytes

[Image helpers](../../web/src/lib/images.ts) take the public image base (including /img) and the stored relative key. [Next configuration](../../web/next.config.ts) disables Next image optimization. The scraper has already compressed and sized the files. A second resizing service would repeat that work.

1. The browser can reuse a fresh copy by URL. Otherwise the request goes to the configured image host. [Wrangler configuration](../../images-worker/wrangler.jsonc) enables Workers Caching across versions on workers.dev, with preview URLs off. A shared hit can avoid running application code. A miss that reaches the handler follows the steps below. There is no explicit cache.match, purge or local object cache in this code. Actual hit rates and cache eligibility require response evidence.
2. [fetch → handle](../../images-worker/src/index.ts) rejects methods other than GET and HEAD with 405, Allow and no-store. It parses the URL and rejects a nonempty search string or a pathname outside IMAGE_PATH. Validation sees the URL parser's pathname. It does not decode arbitrary keys for lookup.
3. Example path `/img/movies/0123456789abcdef01234567/poster-0123abcd-w342.webp`. The movie part must have 24 lowercase hexadecimal digits and the content tag eight. Posters allow 185, 342 and 780. Backdrops allow 640, 780, 1280 and 1920. Even a legitimate object at another width is unreachable through this handler.
4. Strip /img/ and call IMAGES.get for the body or IMAGES.head for metadata only. This binding gives the script access without exposing storage keys to visitors. The code only reads. The binding itself is a capability to the bucket. Private access is the documented intent. Public R2 settings cannot be proved from Wrangler.
5. A successful response streams WebP with the object's byte size and HTTP ETag, a tag identifying a version. HEAD omits the stream. Both get public, immutable, 31,536,000 seconds. The handler does not implement its own conditional 304 or range logic. New content should get a new URL. A redeploy alone may leave old images visible.
6. Missing object or rejected path gives plain 404 with 60 seconds of public caching. An R2 exception gives 503 with no-store. All helper responses prevent content sniffing. There is no referrer gate, visitor authentication or application request log. A known valid path is public. Provider errors before invocation can look different.

The default deploy binds moviespk-prod. The dev override binds moviespk-dev. Both use the same path rules. See [storage](14-cloudflare-r2-storage.md), [deployment gates](21-deployment-and-infrastructure.md) and [quota assumptions](26-costs-quotas-and-external-services.md).

## Scheduled Worker

[cron-worker](../../cron-worker/src/index.ts) has scheduled only. Its [configuration](../../cron-worker/wrangler.jsonc) disables workers.dev and preview URLs. It has no image or database binding. A repository-scoped dispatch credential lets it request a workflow on main. A successful request says nothing about the result of that workflow. There is no separate dev trigger in the file. See the [calendar and failure rules](16-cron-jobs-and-scheduled-automation.md).

## Browser graphics

[stage.ts](../../web/src/components/projector/stage.ts) starts a module Worker from [worker.js](../../web/src/components/projector/worker.js). This lets the page send drawing commands to another browser thread. A transferred canvas and the local renderer support the projector effect. Messages include readiness, dimensions, resize, information replies by ID, slow frames, lost context and unavailable WebGL. Inspect [HeroProjector](../../web/src/components/HeroProjector.tsx) and the still in web/public/projector when the effect is missing. This travels with the web build and needs neither Cloudflare credential. No application service worker for offline page caching was identified.

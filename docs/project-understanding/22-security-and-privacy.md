# What information crosses each boundary?

The application reads public listings and serves visitors without a ticket account flow. Protection depends on limiting writes, validating external data and keeping credentials out of downloaded code. These are static observations. Provider controls and actual permissions remain unverified.

## Visitor and browser

[LocationProvider](../../web/src/features/location/LocationProvider.tsx) uses browser geolocation and city selection. [Storage](../../web/src/features/location/storage.ts) can retain a point, city, source and time under moviespk.location.v1 on that device. Forget clears saved state. Storage failures can leave in-memory state. Browser-side distance calculation avoids submitting precise coordinates to the site's nearby endpoint in the normal UI. City and search URLs can still expose preferences to browser history or infrastructure. A direct API caller can include coordinates. Outbound directions and bookings leave the site's control. Language selection can set wadi_lang.

[Next headers](../../web/next.config.ts) restrict network connections and fonts to self and permit an enabled image host and data images. Inline script execution is explicitly allowed to support hydration with cached pages. Development also permits eval. [Structured markup](../../web/src/lib/seo.ts) escapes less-than characters and line separators. React text rendering and [ingestion checks](../../scraper/src/moviespk_scraper/pipeline/validate.py) reduce markup exposure. An HTTP(S) prefix test alone cannot establish ownership of a booking host.

## Public service

[Express](../../api/src/app.ts) uses Helmet, simple query parsing and no powered-by header. [CORS](../../api/src/middleware/cors.ts) varies on Origin, grants matching origins GET, HEAD and OPTIONS with 600-second preflight caching and returns 204 to OPTIONS. Browsers enforce this reading rule. A public URL can still receive non-browser requests. [Policy schemas](../../api/src/policies.ts) restrict query values and cap outputs. Constructing queries from typed values reduces the risk of treating arbitrary query objects as database instructions.

The [infrastructure record](../infrastructure.md) describes 300 requests per IP per 60 seconds for /api paths, web enforcement with 429 and direct API logging only. The audit says a rate test was skipped. No equivalent application counter was found. The [API logger](../../api/src/lib/log.ts) records path without query, method, status, request ID and timing. Provider access logs are independent.

## Privileged jobs

- Separate read and write roles are the intent. The dated [security record](../security.md) describes shared dev and production identities and [infrastructure](../infrastructure.md) records broad network access for dynamic addresses. Check grants independently. The access test attempts writes.
- Worker IMAGES is a resource binding. The scraper uses bucket credentials. A separate scripts-write credential deploys code. A dispatch token in Cloudflare authorizes Actions requests. A GitHub job token may also update issues or re-enable workflows. Do not put any of them in NEXT_PUBLIC variables, examples, failure screenshots or artifacts.
- [Robots checks](../../scraper/src/moviespk_scraper/core/robots.py), throttling and source evidence govern automated requests. They cannot decide current permission disputes. Excalibur is an optional direct transport. Its [vendor notice](../../vendor/excalibur/README.md) requires private handling. Treat repository visibility as a separate owner decision requiring review.
- [Redaction](../../scraper/src/moviespk_scraper/core/redact.py) and restricted header capture reduce leakage. Review saved bodies and seat reports privately before sharing. A file called private or a short expiry does not establish an access policy.
- [Secret scan](../../.github/workflows/ci-secrets.yml) uses Gitleaks with redaction and [repository rules](../../.gitleaks.toml). Locked installs, revision-pinned action references, audits and Dependabot reduce supply-chain uncertainty. They cannot prove an absence of vulnerabilities.

If exposure is suspected, restrict circulation, identify the credential owner and follow the revocation, replacement and verification sequence in the [runbook](../runbook.md). Deleting a local copy cannot revoke an issued credential. See [findings](30-current-limitations-and-findings.md).

# 06 · How the website asks for listings

When someone chooses Lahore, the website needs films with a show left there. A small service called the backend answers this kind of question. Its application programming interface (API) defines the questions clients can ask. Keeping the database behind it lets a phone receive just the fields it needs without knowing a database password.

## Read one exchange

HTTP is the convention for requesting something at a web address and sending back a status, headers and usually a body. A request might say `GET /api/v1/movies?city=lahore`. GET reads. The path identifies a resource and the part after the question mark filters it. This resource-oriented style is called REST. Each request carries its own scope. There is no login or session lookup here. The `v1` path identifies this version of the interface. The health handler's separate software version is `0.1.0`.

A response might have status 200 (success), headers telling a browser how long to reuse it and this JSON body. JSON represents named values in braces and lists in brackets.

```json
{"data":[],"meta":{"generatedAt":"2026-12-28T18:59:00.000Z"}}
```

This successful answer has no matching movies. A broken connection would normally cause a 500 at the API. The website may still show earlier data or a fallback. `generatedAt` says when the service answered, not when cinemas supplied listings. Some routes add `dataAsOf` from the most recent cinema update. A single recent cinema can hide a stale one in a list.

## Entry points and responsibilities

1. [Package scripts](../../api/package.json) target Node 22 or later. In the API directory, `npm run dev` uses tsx to restart [server.ts](../../api/src/server.ts) on edits. It listens on `PORT`, default 4000. The build script uses TypeScript's compiler with [build settings](../../api/tsconfig.build.json). The Vercel integration expects the default application export from [app.ts](../../api/src/app.ts). Hosting configuration outside Git remains unverified.
2. Express dispatches an incoming message to the first appropriate handler. A router groups handlers for related addresses. The application mounts health, cities, cinemas, movies, days, search and status in that order. The paths include their own version prefix. Handlers in [routes](../../api/src/routes) perform database queries directly. There is no separate Express repository or controller class to find.
3. [web/src/lib/api.ts](../../web/src/lib/api.ts) constructs the same paths in two ways. Server rendering uses `API_ORIGIN` plus the path and gives Next a refresh interval. Browser requests use a relative path through [the web rewrite](../../web/next.config.ts). `getJson` throws `ApiRequestError` on a non-successful HTTP status. `serverGetOrNull` converts failures into a null result. The generic TypeScript type alone does not check returned JSON at runtime.

## The ordered checks on a request

A middleware function handles a common step, then passes control on or finishes the response.

| Step | What actually happens | Why it matters |
|---|---|---|
| [requestLogger](../../api/src/lib/log.ts) | Assigns a random `X-Request-Id` and records method, path, status and elapsed milliseconds on finish via Pino. `LOG_LEVEL` defaults to info. | The path omits the query, including location parameters. Upstream platform logs are outside this check. |
| [app.ts](../../api/src/app.ts) | Disables `X-Powered-By` and Express's default response tag. Helmet adds security headers. Express uses the simple query parser. | Avoids advertising Express and treating nested query syntax as database objects. |
| [cors](../../api/src/middleware/cors.ts) | Adds `Vary: Origin`. Exact matches against trimmed, trailing-slash-stripped `CORS_ALLOWED_ORIGINS` receive browser read permission for GET, HEAD and OPTIONS and a 600-second preflight setting. OPTIONS ends with 204 even for unlisted origins. | Cross-origin resource sharing controls browser access to a response. A direct non-browser request still works. |
| [policy](../../api/src/policies.ts) and [validateQuery](../../api/src/middleware/validate.ts) | Zod checks known query keys, types and ranges before database work. Parsed values go in `res.locals.query`. Path handlers check identifiers separately with [slugOr404](../../api/src/lib/params.ts). | Invalid query fields get 400, invalid path identifiers 404. |
| [cacheHeaders](../../api/src/middleware/cacheHeaders.ts) and [etag](../../api/src/middleware/etag.ts) | The policy sets browser and edge lifetimes. Except on health, a wrapper tags successful JSON according to data and dataAsOf. | A saved representation stays reusable even when generatedAt changes. |
| [dbAccess](../../api/src/db.ts) and [serialize](../../api/src/lib/serialize.ts) | Route code selects, sorts, groups and limits records. Serializers select public fields and turn database types into JSON. | Clients never need to understand MongoDB's internal IDs or coordinate order. |
| [notFound and errorHandler](../../api/src/middleware/errorHandler.ts) | An unmatched path or method becomes 404. Expected [ApiError](../../api/src/lib/errors.ts) responses preserve code, message and optional details. Unexpected failures log path and error type and return a generic 500. Error responses lose edge headers and ETag and get `no-store`. | Keeps internal exception details out of the body and avoids requesting that intermediaries store failures. |

No application-level per-client request counter appears in this chain. Limits on returned rows, caching, input validation and database connection limits each address different costs. None establishes a platform rate limit. Express can answer HEAD through its GET routes without a response body. No write endpoint is registered.

## Where to look next

[The endpoint catalog](07-api-endpoint-reference.md) maps each request to a handler, result and cache policy. [Database internals](09-database-and-data-model.md) explains connection reuse and writer ownership. [Shared contracts](20-shared-code-and-contracts.md) shows which constraints tests exercise. [Policy tests](../../api/test/policies.test.ts) cover route registration, caps, invalid inputs, tags and error caching. These are source observations. No test runner or live service was started for this investigation.

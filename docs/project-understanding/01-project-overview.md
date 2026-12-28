# What Cinema Ki Wadi does

The [project statement](../../project_statement.md) describes the problem of comparing fragmented cinema schedules in Pakistan. One catalogue lets someone look for a film, compare branches and continue to the cinema. The application is non-commercial in its decision records. The older name MoviesPK survives in package names, databases, infrastructure and browser storage.

## Reading implementation status

Status | Evidence and scope
---|---
Implemented | English and Urdu routes, movie and cinema views, date and city changes, browser search, distance estimates, outbound links and status. See [website](05-frontend-and-website.md).
Implemented | Read-only Express service and scheduled collection through five adapter families. The configuration contains 27 enabled branches. This counts configuration, without claiming all sources respond.
Partial or experimental | Inventory observations and comparison with operator exports. A positive count has limited meaning. No reservation transaction or comprehensive live seat map is established.
Disabled or gated | Public seat display has its own web switch. The standalone seats job is unfinished. Optional Excalibur transport requires configuration. Test-only pages need a special build.
Configured | Worker publishing, schedules, retention tasks and backup artifacts. Their last execution cannot be inferred from source.
Legacy and planned | Older delivery alternatives and milestone plans remain useful for intent. Follow [decision history](29-project-history-and-decisions.md) before treating any plan as current.
Unverified | Live access permissions, actual quota consumption, uptime, source permissions today and current production versions.

## Which program is running?

The browser runs while a visitor uses the site. A local development server keeps listening until stopped. Hosted page and API code can run on demand, with responses reused between visits. MongoDB and object storage keep data independently of individual requests. A GitHub runner exists for a job. Cloudflare calls one Worker on a clock and the other on image requests. No continuously running Python collection daemon is required by these workflows.

A successful API request can return an empty list. A successful scrape can still leave an unmatched title. A working page can still have missing artwork. Diagnose each result with the [system map](02-complete-system-architecture.md).

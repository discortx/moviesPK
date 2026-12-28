# Which environment am I looking at?

An environment is a particular combination of code, settings, permissions and data. A branch label only identifies code. A preview that reads a production API can display real production listings.

Context | Website and API | Database and source | Images and jobs | Exposure
---|---|---|---|---
Local | Next on 3000, Express on 4000 | MongoDB 7 on loopback via Compose or development process, sample seed or chosen URI | Template disables remote art. Replay can use fixtures. No automatic local schedule | Intended local. Check actual listener bindings
Automated tests | Vitest, Playwright site 3100 and mock API 3200, optional second site 3101 | Temporary MongoDB for API, service container for Python integration, examples for contracts | Simulated Worker binding. Manual R2 integration is a real dev write | Runner and local artifacts
Hosted dev resources | No independent long-lived dev web/API deployment established | Documented Atlas moviespk_dev, potentially real scheduled cinema data | moviespk-dev and moviespk-img-dev. Default workflow selector dev | Worker URL intended accessible, bucket intended private
Preview | Separate Vercel builds possible per connected project | Follows API_ORIGIN and API database configuration. Neither branch-specific storage nor a paired API preview is automatic in source | Build-specific image base. No dedicated preview Worker URL configured | Dashboard protection unknown
Production design | cinema.wadi.pk and moviespk-api.vercel.app | Atlas moviespk with real cinema and enriched data | moviespk-prod, moviespk-img, moviespk-cron. Production writes depend on workflow settings | Public pages, read endpoints and art. Provider access unverified

No separate staging stack was identified. A test override can introduce real traffic. A seeded development database is also writable. [Compose](../../docker-compose.yml) persists mongo-data. The [alternative development launcher](../../api/scripts/dev-mongo.mjs) is a different process. Avoid competing for the same port.

## Trace the resource, starting at the screen

1. Identify the build revision and hosting project. Check the configured site URL separately from the address actually opened. A canonical URL tells search engines the preferred address.
2. Match the web build's API_ORIGIN to a specific API deployment. Then check the API's database **name** and intended read identity. Do not copy connection strings into diagnostics.
3. Compare the last writing job's environment and MONGODB_DB. Check its R2_BUCKET against the public image base and [Worker binding](../../images-worker/wrangler.jsonc). A correct API with the wrong image environment produces plausible listings and missing posters.
4. Compare the repository selector and individual dispatch inputs. Only the full and canary expressions force off-main runs into dry dev mode. Export relies on the selector and environment protections. The scheduled clock targets main. Health uses a fixed API host even when testing another site.

[Security audit row 2.1](../security.md) records shared identities across databases in December. A database name is a selector, not an access barrier. The [infrastructure record](../infrastructure.md) describes branch restrictions and scoped R2 credentials, which require dashboard confirmation. Separate data helps contain destructive tests only when every target and permission is correct.

See [settings](19-configuration-and-environment-variables.md), [deployments](21-deployment-and-infrastructure.md) and [local procedure](32-project-owner-maintenance-guide.md).

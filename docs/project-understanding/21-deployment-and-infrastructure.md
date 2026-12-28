# From a branch to a deployed service

Deployment makes a particular build available to users. This project has several independently replaceable builds. The website can move forward while the API, image service and collector remain unchanged.

## Code and review

1. A developer changes a branch and can run package-specific checks. Local [pre-commit hooks](../../.pre-commit-config.yaml) require installation. Some formatters rewrite files.
2. Pull requests trigger Actions checks. Several workflows compare paths before doing heavy work. A successful filter job alone says little about runtime behavior. [Tests](24-testing-and-quality-assurance.md) describes what each check exercises.
3. The recorded Vercel setup connects separate projects rooted at web and api. A preview is a candidate build whose connectivity comes from its own environment. Git linkage, ignored builds, branch protection and required checks are dashboard state. There is no Actions command deploying the web app or API here.
4. A merge to main can trigger connected production builds and the applicable path-filtered Worker workflows. A scraper merge affects future checkouts. It does not itself start a full scrape through a push trigger.

## What serves the site

The [web package](../../web/package.json) builds with next build. [Next configuration](../../web/next.config.ts) compiles routing and headers. The [API package](../../api/package.json) checks a tsc build in CI. The hosting entry exports the [Express app](../../api/src/app.ts). Vercel can invoke that application as a serverless function, providing execution capacity when requests arrive. The local server file separately opens a listening port. Hosted build overrides and exact function packaging are unverified.

[ADR 0011](../adr/0011-website-on-cinema-wadi-pk.md) and [infrastructure](../infrastructure.md) record a DNS-only cinema alias under wadi.pk pointing to Vercel. DNS translates the public name into a destination. HTTPS uses a certificate for the requested host and encrypts transport. Live DNS answers, certificate validity and the recorded Mumbai region were not checked. Browser /api paths travel through the website rewrite. Server fetches can use the API host directly. Image requests go to workers.dev independently.

## Worker release gates

Both workflows run on relevant main pushes including their own workflow file, or manual dispatch. They check repository identity, read contents, serialize their own deployments without cancelling a running deployment, install locked Node packages and map the production deployment token only to Wrangler steps.

- [Image workflow](../../.github/workflows/deploy-images-worker.yml) runs wrangler deploy --env dev with the production **credential environment**. The target remains the dev binding. A [smoke test](../../.github/scripts/smoke-images-worker.sh) probes status and headers even on an empty bucket. The next job uses images-approval. Production then deploys with an empty environment override and repeats the smoke test. Dev and production jobs each have ten minutes.
- [Clock workflow](../../.github/workflows/deploy-cron-worker.yml) goes directly through images-approval and then deploys the default cron Worker. No public endpoint smoke test exists. Review scheduled invocation logs and resulting workflow run names. Its GitHub dispatch credential lives separately from the deployment credential.
- Both approval jobs have five-minute execution timeouts. The actual reviewer requirement must exist in GitHub settings. A failed prerequisite prevents a dependent job. A failed smoke test after publishing does not automatically reverse a deployment.

## Rollback boundaries

The [runbook](../runbook.md) records an Instant Rollback drill on 3 December 2026. Identify the affected Vercel project and its prior Production deployment, check compatibility with the other project and use the documented rollback control only under incident authority. The runbook calls for Undo Rollback or promotion after a fix. A Worker recovery needs its own known-good revision and deployment review. Neither procedure rewinds MongoDB, cache entries, object deletions or published artifacts. See [owner guide](32-project-owner-maintenance-guide.md).

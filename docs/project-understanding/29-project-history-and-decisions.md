# Why older documents disagree

The repository keeps plans, dated investigations and design decisions side by side. A decision record explains why a direction changed. Source code shows which parts reached this checkout. Git history can establish that code changed without proving it was deployed.

## Delivery decisions

- The [original statement](../../project_statement.md), [architecture](../../architecture.md), [archived first plan](../archive/plan-v1.2.md) and [second plan](../archive/plan-v2.0.md) preserve earlier scope and alternatives. The architecture has its own numbered decisions. Use full filenames when referring to the separate docs/adr series.
- [0001](../adr/0001-respect-robots-txt.md) puts source restrictions ahead of coverage. Current fetching and canary evidence checks carry that decision into code. [Cinema research](../cinema-investigation/README.md) documents earlier observations. Recheck the current registry and YAML before counting branches.
- [0007](../adr/0007-no-custom-domain-v1-delivery.md), 22 November 2026, recorded the move away from CineNear to MoviesPK and the lack of a custom domain. Earlier plans considered a Cloudflare-fronted API and custom image domain. Both delivery assumptions changed.
- [0009](../adr/0009-reinstate-r2-and-worker-image-delivery.md), 23 November, reinstated R2 after a proposal to drop it. A Worker and private bucket avoid a dedicated image domain. The owner accepted residual spend risk. [0008](../adr/0008-zero-cost-architecture.md), accepted 25 November, records the cost gate and Vercel direction. Numbers do not reflect acceptance order.
- [0010](../adr/0010-cloudflare-cron-dispatcher.md), 29 November, cites missed GitHub schedule slots. Cloudflare requests runs while GitHub still executes them. [Runbook observations](../runbook.md) explain the redundancy.
- [0011](../adr/0011-website-on-cinema-wadi-pk.md), 12 December, records Cinema Ki Wadi and cinema.wadi.pk for the website. The image host and many internal identifiers stayed unchanged. [Launch notes](../launch.md) preserve earlier measurements. [SEO plan](../../plan_seo.md) and [tracking](../seo-tracking.md) describe discovery separately from deployment.

## Code milestones from local Git history

Revision | Evidence
---|---
6687eaa | Initial MoviesPK web application with Next and Tailwind
2d3453e | Robots matching made independent of Python version
e50dcfc | Hashed Python installs for production jobs
a4b09c4 | Alarm for stopped collection
cfc8510 | Product rename and domain change
7b3d393 and 1007c0f | Direct Excalibur fetch automation, seat pause and process reuse
57c675d, 979201f, 93b52fe, 04e15f9 and 700ef32 | Language routing, message extraction, Urdu layout, switch and release
8fda916 and 920501a | Artwork corrections are operational changes as well as code history
2dd5c72 and 315b290 | Navigation, hero and search layout near the reviewed merge

[Design](../../design.md), [redesign plan](../design/figma-redesign-plan.md), [usability notes](../design/minimal-pass-usability.md) and [Urdu wording](../urdu-wording.md) help interpret the UI. They do not represent four separate running applications. [Seat pilot](../seat-inventory-pilot.md) concerns evidence gathering. Compare it with the disabled public display. The audit's statement that no implementation existed describes its own early review. See [current findings](30-current-limitations-and-findings.md).

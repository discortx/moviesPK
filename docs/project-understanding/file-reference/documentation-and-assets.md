# Records, media and licenses

Documents are owner evidence and design history. Archived plans are legacy. Public assets travel with the web deployment. Removing a referenced file can break its image, font, attribution or verification URL.

[Reading key and cross-reference limits](README.md) · 59 paths

### [`docs/adding-a-cinema.md`](../../../docs/adding-a-cinema.md)

Onboarding procedure for evidence collection, configuration, adapter tests and rollout. Compare current YAML before enabling a branch.

### [`docs/adr/0001-respect-robots-txt.md`](../../../docs/adr/0001-respect-robots-txt.md)

ADR-0001: Respect robots.txt when scraping cinema sites

### [`docs/adr/0007-no-custom-domain-v1-delivery.md`](../../../docs/adr/0007-no-custom-domain-v1-delivery.md)

ADR-0007: Run v1 without a custom domain (API edge cache and image delivery)

### [`docs/adr/0008-zero-cost-architecture.md`](../../../docs/adr/0008-zero-cost-architecture.md)

ADR-0008: Zero-cost architecture and gate G0

### [`docs/adr/0009-reinstate-r2-and-worker-image-delivery.md`](../../../docs/adr/0009-reinstate-r2-and-worker-image-delivery.md)

ADR-0009: Reinstate Cloudflare R2 and serve posters from a Worker on workers.dev with Workers Caching

### [`docs/adr/0010-cloudflare-cron-dispatcher.md`](../../../docs/adr/0010-cloudflare-cron-dispatcher.md)

ADR-0010: Start the scheduled workflows from a Cloudflare Cron Trigger

### [`docs/adr/0011-website-on-cinema-wadi-pk.md`](../../../docs/adr/0011-website-on-cinema-wadi-pk.md)

ADR-0011: Serve the website on cinema.wadi.pk and rename the product "Cinema Ki Wadi"

### [`docs/archive/plan-v1.2.md`](../../../docs/archive/plan-v1.2.md)

MoviesPK — Implementation Plan

### [`docs/archive/plan-v2.0.md`](../../../docs/archive/plan-v2.0.md)

MoviesPK — Implementation Plan (v2.0, zero-budget)

Historical CinemaAdapter example. The registry and adapters determine current behavior.

### [`docs/capacity.md`](../../../docs/capacity.md)

Capacity and usage log

### [`docs/change-report-r2.md`](../../../docs/change-report-r2.md)

Change report: R2 reinstated with Worker image delivery (OD9, OD10)

### [`docs/cinema-investigation/README.md`](../../../docs/cinema-investigation/README.md)

Cinema investigation (P0-08)

### [`docs/cinema-investigation/chalo.md`](../../../docs/cinema-investigation/chalo.md)

Early Chalo source investigation. The proposed adapter now exists in the registry.

### [`docs/cinema-investigation/cinepax.md`](../../../docs/cinema-investigation/cinepax.md)

Cinepax (adapter A: public JSON)

### [`docs/cinema-investigation/cue.md`](../../../docs/cinema-investigation/cue.md)

CUE Cinemas (adapter vista)

### [`docs/cinema-investigation/nueplex.md`](../../../docs/cinema-investigation/nueplex.md)

Group D: Nueplex Cinemas (Karachi)

### [`docs/cinema-investigation/schedules.md`](../../../docs/cinema-investigation/schedules.md)

Group C: schedules platform (The Arena, CineGold Plex)

### [`docs/cinema-investigation/vista.md`](../../../docs/cinema-investigation/vista.md)

Vista HTML group (adapter B): Universal Cinemas, CineStar

### [`docs/cinema-viability-audit.md`](../../../docs/cinema-viability-audit.md)

MoviesPK: Cinema Viability Audit (GO/NO-GO)

### [`docs/design/figma-redesign-plan.md`](../../../docs/design/figma-redesign-plan.md)

Figma redesign: build plan

### [`docs/design/minimal-pass-usability.md`](../../../docs/design/minimal-pass-usability.md)

Minimal pass: usability test

### [`docs/dev-setup.md`](../../../docs/dev-setup.md)

Local development setup

### [`docs/excalibur.md`](../../../docs/excalibur.md)

Excalibur for cinema listings

### [`docs/free-tier-verification.md`](../../../docs/free-tier-verification.md)

MoviesPK — Free-tier and platform verification

### [`docs/img/firewall-api.png`](../../../docs/img/firewall-api.png)

Historical operator screenshot for firewall api. Treat as sensitive evidence.

### [`docs/img/firewall-web.png`](../../../docs/img/firewall-web.png)

Historical operator screenshot for firewall web. Treat as sensitive evidence.

### [`docs/img/security/cf-billing-alert.png`](../../../docs/img/security/cf-billing-alert.png)

Historical operator screenshot for cf billing alert. Treat as sensitive evidence.

### [`docs/img/security/cf-deploy-token.png`](../../../docs/img/security/cf-deploy-token.png)

Historical operator screenshot for cf deploy token. Treat as sensitive evidence.

### [`docs/img/security/cf-overview.png`](../../../docs/img/security/cf-overview.png)

Historical operator screenshot for cf overview. Treat as sensitive evidence.

### [`docs/img/security/cf-r2-dev.png`](../../../docs/img/security/cf-r2-dev.png)

Historical operator screenshot for cf r2 dev. Treat as sensitive evidence.

### [`docs/img/security/cf-r2-prod.png`](../../../docs/img/security/cf-r2-prod.png)

Historical operator screenshot for cf r2 prod. Treat as sensitive evidence.

### [`docs/img/security/cf-r2-tokens.png`](../../../docs/img/security/cf-r2-tokens.png)

Historical operator screenshot for cf r2 tokens. Treat as sensitive evidence.

### [`docs/img/security/cf-subscriptions.png`](../../../docs/img/security/cf-subscriptions.png)

Historical operator screenshot for cf subscriptions. Treat as sensitive evidence.

### [`docs/infrastructure-and-legal-audit.md`](../../../docs/infrastructure-and-legal-audit.md)

MoviesPK: Infrastructure, Cinema Viability and Legal Readiness Audit

### [`docs/infrastructure.md`](../../../docs/infrastructure.md)

Dated inventory of accounts, domains, environment choices, image delivery and firewall rules. Useful for comparing current dashboard state with launch assumptions.

### [`docs/launch.md`](../../../docs/launch.md)

Soft launch and watch week (P4-06)

### [`docs/performance.md`](../../../docs/performance.md)

Historical measurements and cache experiments. Compare against the thresholds in web/lighthouserc.json.

### [`docs/runbook.md`](../../../docs/runbook.md)

Operator response guide covering stale data, alerts, deployment, removal, backup restore and incident drills. Review side effects in chapter 25.

### [`docs/seat-inventory-pilot.md`](../../../docs/seat-inventory-pilot.md)

Evidence for comparing screening-level counts with partner exports. Public seat labels remain disabled.

### [`docs/security.md`](../../../docs/security.md)

Dated control checklist with accepted exceptions, including database identity sharing.

### [`docs/seo-tracking.md`](../../../docs/seo-tracking.md)

Search discovery and measurement log. Read alongside the sitemap and robots implementation.

### [`docs/urdu-wording.md`](../../../docs/urdu-wording.md)

Translation review record. Check web/src/messages and URDU_LIVE for the actual rendered copy.

### [`web/public/fonts/noto-naskh-OFL.txt`](../../../web/public/fonts/noto-naskh-OFL.txt)

Font redistribution terms.

### [`web/public/fonts/noto-naskh-urdu.woff2`](../../../web/public/fonts/noto-naskh-urdu.woff2)

Local Urdu typeface for the layout.

### [`web/public/fonts/noto-nastaliq-OFL.txt`](../../../web/public/fonts/noto-nastaliq-OFL.txt)

Font redistribution terms.

### [`web/public/fonts/noto-nastaliq-urdu.woff2`](../../../web/public/fonts/noto-nastaliq-urdu.woff2)

Local Urdu typeface for the layout.

### [`web/public/google9e115c007e38cb42.html`](../../../web/public/google9e115c007e38cb42.html)

Search ownership verification file.

### [`web/public/logos/arena.webp`](../../../web/public/logos/arena.webp)

Cinema chain logo selected by chainLogos.ts.

### [`web/public/logos/chalo.webp`](../../../web/public/logos/chalo.webp)

Cinema chain logo selected by chainLogos.ts.

### [`web/public/logos/cinegold.webp`](../../../web/public/logos/cinegold.webp)

Cinema chain logo selected by chainLogos.ts.

### [`web/public/logos/cinepax.webp`](../../../web/public/logos/cinepax.webp)

Cinema chain logo selected by chainLogos.ts.

### [`web/public/logos/cinestar.webp`](../../../web/public/logos/cinestar.webp)

Cinema chain logo selected by chainLogos.ts.

### [`web/public/logos/cue.webp`](../../../web/public/logos/cue.webp)

Cinema chain logo selected by chainLogos.ts.

### [`web/public/logos/nueplex.webp`](../../../web/public/logos/nueplex.webp)

Cinema chain logo selected by chainLogos.ts.

### [`web/public/logos/universal.webp`](../../../web/public/logos/universal.webp)

Cinema chain logo selected by chainLogos.ts.

### [`web/public/projector/still.webp`](../../../web/public/projector/still.webp)

Static projector fallback.

### [`web/public/tmdb-logo.svg`](../../../web/public/tmdb-logo.svg)

Visual identity or attribution artwork for tmdb-logo.svg

### [`web/public/wadi/mark.svg`](../../../web/public/wadi/mark.svg)

Visual identity or attribution artwork for mark.svg

### [`web/src/app/favicon.ico`](../../../web/src/app/favicon.ico)

Visual identity or attribution artwork for favicon.ico

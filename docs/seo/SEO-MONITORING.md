# Read-only checks after owner-approved release

Keep the existing production schedules unchanged. No new cron jobs, credentials or tracking pixels. Commands below are for an operator on a trusted workstation. Use the existing desktop OAuth reader outside the checkout for Google data. The former service-account prototype is unnecessary.

## Public sample

Run the unit checks with `node --test scripts/seo*.test.mjs`. From the project root use `node scripts/seo-monitor.mjs <absolute-private-state-file>` for a manually approved public check. Use a new file under the owner's private directory. The monitor checks XML location syntax, expected origin, duplicates, en/ur pairing and a drop greater than 25% against the previous accepted count. Review the actual diff before accepting a smaller inventory. The threshold is a triage choice. It is not a minimum number of indexable pages.

The sample rotates priority cities, films and venues, with at most ten requests spaced 2.5 seconds apart. One public English status document checks every listed branch, including missing rows and the all-empty case. Deploy the corresponding new status labels first. A change to the table structure or labels calls for monitor review. Do not retain operator diagnostics. Review the first failure, compare a later run and investigate repeated origin, robots, canonical, expiry, age and link alerts. Confirm raw payload warnings against visible schedule times and JSON-LD. A valid historical timestamp can occur in serialized data. Use the original source, dataAsOf and individual scrape-run timestamps. Check locale counterparts, headers and links separately when a failure occurs. A successful sample cannot certify the entire site.

## Local measurement

Use the isolated mock API and a production web build as configured by web/playwright.config.ts. Never set E2E_API_ORIGIN for this check. With the local fixture server running on port 3100 run `node scripts/seo-lab.mjs --focus` from web. CHROME_CHANNEL=chrome uses installed Chrome. Without --focus the script also checks city, search and detail pages and desktop. Compare five cold runs on the same machine. Record median LCP, maximum CLS, transferred scripts, image request counts and long-task excess. The last metric is a diagnostic proxy, not Lighthouse TBT. Review LCP over 2500 ms, session CLS over 0.1, viewport overflow or deteriorating byte counts. Repeat the repository's performance and accessibility checks under the actual CI profile before approval.

## Private comparison

Maintain a manual ledger at release, 24 hours, day 7, day 14 and day 28. Review the private recovery instructions and dated validation set. Use the exact HTTPS property, final Pacific dates, complete periods and the same URL cohort. Record sitemap errors, new crawls, verdict and canonical changes separately from query, device and landing-page observations. Do not pool page and property totals. A count drop on a very small base is a signal for review. Exclude unavailable days. Compare newly eligible and removed routes separately. No public CI artifacts, search terms or raw Google records.

If scheduling is approved later, prefer one small public sample per day and a weekly rotating search sample. Stop on quota responses, significant repeat failures or unexpected traffic. No action here requests indexing or modifies an external property.
